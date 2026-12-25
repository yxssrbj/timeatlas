// Builds today's provinces for the maps of 1994 and 2012 from Natural Earth's states and
// provinces (public domain). Chronas draws one set of historical regions for every year, which
// puts places in the wrong modern country. In two steps, run by scripts/fetch-regions.sh:
//
//   node scripts/build-regions.mjs shapes <ne_10m_admin_1_states_provinces.shp>
//     writes public/regions.json, which fit-coast.sh then fits to our coast.
//   node scripts/build-regions.mjs owners
//     gives each region to the realm it lies in on each map, writes public/region-rulers.json,
//     and redraws that map's borders along the regions, so the two sets of lines are one.
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { geoCentroid, geoContains } from 'd3-geo'
import mapshaper from 'mapshaper'
import { feature } from 'topojson-client'
import { fixWinding } from '../src/borders.ts'

const YEARS = [1994, 2012]
const GRID = 30_000 // the same rounding as the borders (fit-coast.mjs)
const at = (name) => fileURLToPath(new URL(`../public/${name}`, import.meta.url))
const read = (name) => JSON.parse(readFileSync(at(name), 'utf8'))
const featuresOf = (topo) => feature(topo, Object.values(topo.objects)[0]).features
const run = async (commands, inputs = {}) => {
  const out = await mapshaper.applyCommands(`${commands} -o out.json format=geojson geojson-type=FeatureCollection`, inputs)
  return JSON.parse(String(Object.values(out)[0])).features
}
const collection = (features) => ({ type: 'FeatureCollection', features: structuredClone(features) })

/** Cut into units too small for a world map; their `region` is the size other countries use. */
const MERGED = ['United Kingdom', 'Slovenia', 'Latvia', 'Macedonia', 'Azerbaijan', 'Kosovo', 'Malta', 'Hong Kong S.A.R.', 'Uganda', 'Philippines', 'Burkina Faso']
/** Smaller than this on average, in km², a country's provinces become one shape. */
const TINY = 60
const KIND = /^(Autonomous )?Republic of | \((Region .*|ARMM|CAR)\)$|( (Economic|Administrative|Regional|Autonomous|Prefecture|Voivodeship|Province|Governorate|Region|Oblast|Okrug|Krai|County|Department|District|Canton|Municipality|Republic|Zone|Corporation))+$/g
const each = (realm, ...admins) => Object.fromEntries(admins.map((admin) => [admin, realm]))
/** Whose land a country's regions are on our map, where it isn't a realm of the same name:
 *  another spelling, or a territory drawn with its ruler. One that is neither becomes a realm. */
const HOME = {
  ...each('United States', 'United States of America', 'Guam', 'Northern Mariana Islands'),
  ...each('United Kingdom', 'Pitcairn Islands', 'British Virgin Islands', 'Cayman Islands', 'Bermuda', 'Saint Helena', 'Jersey', 'Guernsey', 'Isle of Man', 'British Indian Ocean Territory', 'South Georgia and the Islands', 'Falkland Islands', 'Akrotiri Sovereign Base Area', 'Dhekelia Sovereign Base Area'),
  ...each('France', 'New Caledonia', 'Saint Pierre and Miquelon', 'French Polynesia', 'French Southern and Antarctic Lands'),
  ...each('Australia', 'Heard Island and McDonald Islands', 'Indian Ocean Territories'),
  'Cook Islands': 'New Zealand',
  Aland: 'Finland',
  'Faroe Islands': 'Denmark',
  'The Bahamas': 'Bahamas',
  'United Republic of Tanzania': 'Tanzania, United Republic of',
  'South Korea': 'Korea, Republic of',
  'North Korea': "Korea, Democratic People's Republic of",
  Myanmar: 'Burma',
  'Democratic Republic of the Congo': 'Zaire',
  'Republic of the Congo': 'Congo',
  Belarus: 'Byelarus',
  'Republic of Serbia': 'Serbia',
  Gambia: 'Gambia, The',
  'Guinea Bissau': 'Guinea-Bissau',
  'Trinidad and Tobago': 'Trinidad',
  'Gaza Strip': 'Gaza',
  'Hong Kong S.A.R.': 'Hong Kong',
  'Northern Cyprus': 'Turkish Cypriot-administered area',
  'Wallis and Futuna': 'Wallis and Futuna Islands',
  'Baykonur Cosmodrome': 'Kazakhstan', // rented to Russia
  'US Naval Base Guantanamo Bay': 'Cuba', // rented to the United States
  'Siachen Glacier': 'India', // held since 1984
  // Our source draws neither as a country, on either map.
  Kosovo: 'Serbia',
  Somaliland: 'Somalia',
}
/** Where the two maps differ from each other, or from today. */
const THEN = {
  1994: {
    'S. Sudan': 'Sudan', // independent in 2011
    'East Timor': 'Indonesia', // independent in 2002
    ...each('Netherlands Antilles', 'Curaçao', 'Aruba', 'Caribbean Netherlands', 'Sint Maarten'),
  },
  2012: { 'S. Sudan': 'South Sudan', 'Caribbean Netherlands': 'Bonaire' },
}
/** Realms the source leaves out that aren't their own country. */
const UNDER = { 'Sint Maarten': 'Netherlands' }
/** Single regions that Natural Earth draws in another country than our maps of both years. */
const APART = {
  'Russia/Crimea': 'Ukraine', // annexed in 2014
  'Russia/Sevastopol': 'Ukraine',
  'France/French Guiana': 'French Guiana',
  'France/Martinique': 'Martinique',
  'France/Guadeloupe': 'Guadeloupe',
}
/** Morocco's border with Western Sahara runs along 27°40′ N, but its regions cross it. */
const SAHARA = 27 + 2 / 3
const STRIP = 1.5 // km wide: a strip of the old map this thin is rounding, not land

async function shapes(source) {
  const all = await run(`-i ${source} -filter 'admin !== "Antarctica"' -each 'km2 = this.area / 1e6' -filter-fields name,name_en,region,geonunit,admin,km2`)
  const morocco = all.filter((f) => f.properties.admin === 'Morocco')
  const cut = (box) => run(`-i m.json -clip bbox=${box}`, { 'm.json': collection(morocco) })
  const south = await cut([-18, 20, 0, SAHARA])
  for (const f of south) f.properties.admin = 'Western Sahara'
  all.splice(0, all.length, ...all.filter((f) => !morocco.includes(f)), ...(await cut([-18, SAHARA, 0, 37])), ...south)

  const byCountry = Map.groupBy(all, (f) => f.properties.admin)
  for (const [admin, list] of byCountry) {
    const tiny = list.reduce((sum, f) => sum + f.properties.km2, 0) / list.length < TINY
    const english = (p) => (p.name_en || p.name || '').replace(KIND, '').trim()
    const count = Map.groupBy(list, (f) => english(f.properties))
    // The few without a region join the one whose middle is nearest.
    const placed = list.filter((f) => f.properties.region).map((f) => [f.properties.region, geoCentroid(f)])
    const nearest = (f) => {
      const [x, y] = geoCentroid(f)
      return placed.map(([region, [a, b]]) => [region, Math.hypot(a - x, b - y)]).sort((a, b) => a[1] - b[1])[0][0]
    }
    for (const f of list) {
      const p = f.properties
      let name = english(p)
      if (count.get(name).length > 1) name = p.name || admin
      if (tiny || !name) name = admin
      else if (MERGED.includes(admin)) {
        name = (p.region || nearest(f)).replace(KIND, '')
        // Britain's are points of the compass, which say nothing without their country.
        if (/^(North|South|East|West)[a-z ]*$/.test(name) && ['Scotland', 'England'].includes(p.geonunit)) name += ` ${p.geonunit}`
      }
      f.properties = { name, admin }
    }
  }
  // Each island on its own: keep-shapes saves only a province's largest piece, which lost Tawi-Tawi.
  const out = await mapshaper.applyCommands(
    `-i r.json -dissolve name,admin -explode -simplify 3% keep-shapes -dissolve name,admin multipart -o regions.json format=topojson`,
    { 'r.json': { type: 'FeatureCollection', features: all } },
  )
  const topo = JSON.parse(String(out['regions.json']))
  topo.objects = { regions: Object.values(topo.objects)[0] }
  writeFileSync(at('regions.json'), JSON.stringify(topo))
  console.log(`regions.json: ${topo.objects.regions.geometries.length} regions from ${all.length}`)
}

async function owners() {
  const regions = featuresOf(read('regions.json'))
  const chronas = read('rulers.json')
  const old = featuresOf(read('provinces.json')).map((f) => f.geometry && geoCentroid(fixWinding(f)))
  const rulers = []
  const held = {}
  const slots = new Map()

  for (const year of YEARS) {
    const realms = new Map()
    for (const f of featuresOf(read(`borders/${year}.json`))) {
      const name = (f.properties.NAME ?? '').trim()
      if (!f.geometry || !name) continue
      // The source draws a few countries, such as the United States, in several shapes.
      if (!realms.has(name)) realms.set(name, { properties: f.properties, shapes: [] })
      realms.get(name).shapes.push(f)
    }
    const added = new Set()
    const owner = regions.map((f) => {
      const { admin, name } = f.properties
      const known = APART[`${admin}/${name}`] ?? THEN[year][admin] ?? HOME[admin]
      if (known && !realms.has(known)) throw new Error(`${year}: no ${known} on the map for ${admin}`)
      const realm = known ?? admin
      if (f.geometry && !realms.has(realm)) {
        realms.set(realm, { properties: { NAME: realm, SUBJECTO: UNDER[realm] ?? realm, wikipedia: '' }, shapes: [] })
        added.add(realm)
      }
      return realm
    })
    held[year] = regions.map((f, i) => {
      if (!f.geometry) return 0
      if (!slots.has(owner[i])) slots.set(owner[i], rulers.push([owner[i], '']))
      return slots.get(owner[i])
    })

    const drawn = regions.flatMap((f, i) => (f.geometry ? [{ ...f, properties: { realm: owner[i] } }] : []))
    // Islands too small for the regions keep the shape the map already had.
    const rest = await run(`-i b.json -erase r.json -explode -filter 'this.area > 1e6 && 2 * this.area / this.perimeter / 1e3 > ${STRIP}'`, {
      'b.json': collection([...realms].flatMap(([realm, { shapes }]) => shapes.map((f) => ({ ...f, properties: { realm } })))),
      'r.json': collection(drawn),
    })
    const joined = await run(`-i a.json -dissolve realm`, { 'a.json': collection([...drawn, ...rest.filter((f) => f.geometry)]) })
    const shape = new Map(joined.map((f) => [f.properties.realm, f.geometry]))
    const gone = [...realms.keys()].filter((realm) => !shape.has(realm))
    const features = [...realms].flatMap(([realm, { properties }]) => (shape.has(realm) ? [{ type: 'Feature', properties, geometry: shape.get(realm) }] : []))
    const out = await mapshaper.applyCommands(`-i ${year}.json -o out.json format=topojson quantization=${GRID}`, { [`${year}.json`]: collection(features) })
    writeFileSync(at(`borders/${year}.json`), String(out['out.json']))
    console.log(`${year}: ${features.length} realms, new: ${[...added].join(', ') || 'none'}; gone: ${gone.join(', ') || 'none'}; ${rest.length} pieces kept from the old map`)

    // A country keeps the colour Chronas gives it in 1994, so crossing into these maps changes little.
    const places = features.map((f) => fixWinding(structuredClone(f)))
    const votes = new Map()
    old.forEach((point, i) => {
      const slot = chronas.held[1994][i]
      const f = point && slot && places.find((p) => geoContains(p, point))
      if (!f) return
      const tally = votes.get(f.properties.NAME) ?? new Map()
      votes.set(f.properties.NAME, tally.set(slot, (tally.get(slot) ?? 0) + 1))
    })
    const taken = new Set(rulers.map(([, colour]) => colour))
    for (const [realm, tally] of [...votes].sort((a, b) => Math.max(...b[1].values()) - Math.max(...a[1].values()))) {
      const ruler = rulers[slots.get(realm) - 1]
      const colour = chronas.rulers[[...tally].sort((a, b) => b[1] - a[1])[0][0] - 1][1]
      if (!ruler || ruler[1] || taken.has(colour)) continue
      ruler[1] = colour
      taken.add(colour)
    }
  }
  // The rest take turns around the colour wheel, which keeps any two in a row apart.
  rulers.forEach((ruler, i) => (ruler[1] ||= wheel(i * 137.5)))
  writeFileSync(at('region-rulers.json'), JSON.stringify({ provinces: regions.length, rulers, held }))
  console.log(`region-rulers.json: ${rulers.length} rulers`)
}

/** A muted colour at an angle of the wheel, written the way Chronas writes them. */
function wheel(degrees) {
  const channel = (n) => {
    const k = (n + degrees / 30) % 12
    return Math.round(255 * (0.5 - 0.22 * Math.max(-1, Math.min(k - 3, 9 - k, 1))))
  }
  return `rgb(${channel(0)},${channel(8)},${channel(4)})`
}

if (process.argv[2] === 'shapes') await shapes(process.argv[3])
else await owners()
