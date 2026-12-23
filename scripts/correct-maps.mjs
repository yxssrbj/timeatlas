// Corrects the places where the maps are wrong, most from 1920 on: shapes left over from an
// older map, land in the wrong country, wrong rulers. Shapes come from another survey or from
// Natural Earth (public domain), never drawn by hand. Each entry links what it rests on; the
// result is checked by correct-maps.test.mjs. Running it twice moves nothing but rounding.
//
//   node scripts/correct-maps.mjs <ne_10m_admin_0_map_units.shp>   (run by scripts/correct-maps.sh)
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { geoContains } from 'd3-geo'
import mapshaper from 'mapshaper'
import { feature } from 'topojson-client'
import { fixWinding } from '../src/borders.ts'

const [unitsShp] = process.argv.slice(2)
if (!unitsShp) throw new Error('usage: correct-maps.mjs <ne_10m_admin_0_map_units.shp>')
const file = (year) => fileURLToPath(new URL(`../public/borders/${year}.json`, import.meta.url))
const GRID = 30_000 // the same rounding as the borders (fit-coast.mjs)
const CRUMB = 1000 // km²: a cut-off scrap this small goes with the land it was cut from
const STRIP = 1.5 // km wide: a strip this thin along a border is rounding, not land to move

const UK = 'United Kingdom'
const wiki = (title) => `https://en.wikipedia.org/wiki/${title}`
const survey = (year, name) => ({ year, name })
const unit = (name) => ({ unit: name })
const box = (w, s, e, n) => ({ box: [w, s, e, n] })
const CRETE = box(23.3, 34.7, 26.5, 35.8)
/** Danish only from 1559 to 1585, between our two maps that show it so. */
const courland = { carve: 'Denmark-Norway', shape: box(20.8, 56, 23, 57.8), to: 'Poland-Lithuania', source: wiki('Bishopric_of_Courland') }
/** A part of it is Swedish in the source on these two maps alone. */
const svalbard = { carve: 'Sweden', shape: box(10, 76, 34, 81), to: 'Denmark-Norway', source: wiki('Svalbard') }

/** drop: remove the shape; land that nothing else covers goes to `into`. set: change its name or
 *  ruler. carve: hand the part of it that lies inside `shape` to the realm `to`. Where a map has
 *  several shapes of one name, `under` (its ruler) or `over` (a point in it) picks one. */
const CORRECTIONS = {
  1500: [corsica('Holy Roman Empire')],
  1530: [corsica('Holy Roman Empire'), courland, { carve: 'Ottoman Empire', shape: CRETE, to: 'Venice', source: wiki('Kingdom_of_Candia') }],
  1600: [
    corsica('Holy Roman Empire'),
    courland,
    { carve: 'Ottoman Empire', shape: CRETE, to: 'Venice', source: wiki('Kingdom_of_Candia') },
    ...['Denmark-Norway', 'Poland-Lithuania'].map((carve) => ({ carve, shape: box(23.3, 58.75, 28.2, 59.8), to: 'Sweden', source: wiki('Duchy_of_Estonia_(1561–1721)') })),
  ],
  1650: [corsica('Milan'), svalbard],
  1700: [
    corsica('Milan'),
    svalbard,
    { carve: 'Cuba (Spain)', shape: box(-78.6, 17.5, -76, 18.7), to: 'England and Ireland', source: wiki('Colony_of_Jamaica') },
  ],
  1715: [
    corsica('France'),
    { carve: 'Virgin Islands (Danemark)', shape: box(-67.4, 17.8, -65.55, 18.6), to: 'Puerto Rico (Spain)', SUBJECTO: 'Spain', source: wiki('Captaincy_General_of_Puerto_Rico') },
  ],
  1880: [{ carve: 'Bulgaria', shape: CRETE, to: 'Ottoman Empire', source: wiki('Ottoman_Crete') }],
  1914: [
    { carve: 'Kingdom of Italy', shape: box(8.4, 41.32, 9.7, 43.04), to: 'France', source: wiki('Corsica') },
  ],
  1920: [
    { set: 'Yemen', over: [49, 14.9], NAME: 'Yemen (UK)', SUBJECTO: UK, source: wiki('Aden_Protectorate') },
    { carve: 'Hejaz', shape: survey(1945, 'Yemen'), to: 'Yemen', source: wiki('Kingdom_of_Yemen') },
    { carve: 'United Kingdom of Great Britain and Ireland', shape: survey(1938, 'Ireland'), to: 'Ireland', source: wiki('Irish_Free_State') },
    northernIreland('United Kingdom of Great Britain and Ireland'),
    { carve: 'Poland', shape: survey(1930, 'East Prussia'), to: 'East Prussia', source: wiki('East_Prussia') },
    { set: 'East Prussia', SUBJECTO: 'Germany', source: wiki('East_Prussia') },
    { carve: 'United Kingdom of Great Britain and Ireland', shape: box(32, 34.4, 34.7, 35.8), to: 'Cyprus', SUBJECTO: UK, source: wiki('British_Cyprus') },
    { carve: 'Mesopotamia (GB)', shape: survey(1945, 'Jordan'), to: 'Jordan', source: wiki('Emirate_of_Transjordan') },
    { carve: 'Mesopotamia (GB)', shape: survey(1945, 'Kuwait'), to: 'Kuwait', source: wiki('Sheikhdom_of_Kuwait') },
    { set: 'Mesopotamia (GB)', NAME: 'Iraq', SUBJECTO: 'Iraq', source: wiki('Mandatory_Iraq') },
  ],
  1930: [
    { set: 'Yemen', over: [49, 14.9], NAME: 'Yemen (UK)', SUBJECTO: UK, source: wiki('Aden_Protectorate') },
    { carve: 'Hejaz', shape: survey(1945, 'Yemen'), to: 'Yemen', source: wiki('Kingdom_of_Yemen') },
    { carve: 'United Kingdom of Great Britain and Ireland', shape: survey(1938, 'Ireland'), to: 'Ireland', source: wiki('Irish_Free_State') },
    northernIreland('United Kingdom of Great Britain and Ireland'),
    { set: 'East Prussia', SUBJECTO: 'Germany', source: wiki('East_Prussia') },
    { set: 'White Russia', NAME: 'USSR', SUBJECTO: 'USSR', source: wiki('Soviet_Union') },
    { carve: 'United Kingdom of Great Britain and Ireland', shape: box(32, 34.4, 34.7, 35.8), to: 'Cyprus', SUBJECTO: UK, source: wiki('British_Cyprus') },
    { carve: 'Mesopotamia (GB)', shape: survey(1945, 'Jordan'), to: 'Jordan', source: wiki('Emirate_of_Transjordan') },
    { carve: 'Mesopotamia (GB)', shape: survey(1945, 'Kuwait'), to: 'Kuwait', source: wiki('Sheikhdom_of_Kuwait') },
    { set: 'Mesopotamia (GB)', NAME: 'Iraq', SUBJECTO: 'Iraq', source: wiki('Mandatory_Iraq') },
  ],
  1938: [
    northernIreland(UK),
    ...["Emirate of Bin Shal'an", 'Hejaz', 'Hail'].map((drop) => ({ drop, into: 'Saudi Arabia', source: wiki('Unification_of_Saudi_Arabia') })),
    { drop: '', over: [42, 30], into: 'Saudi Arabia', source: wiki('Unification_of_Saudi_Arabia') },
    { drop: 'Israel', into: 'Mandatory Palestine (GB)', source: wiki('Mandatory_Palestine') },
    { drop: 'Yemen', over: [49, 14.9], into: 'Yemen (UK)', source: wiki('Aden_Protectorate') }, // the British south
    { carve: 'Saudi Arabia', shape: survey(1945, 'Yemen'), to: 'Yemen', source: wiki('Kingdom_of_Yemen') },
    { drop: 'Oman (British Raj)', into: 'Muscat and Oman', source: wiki('Muscat_and_Oman') },
    { carve: 'India', shape: box(55, 24, 58, 28), to: 'Muscat and Oman', source: wiki('Musandam_Governorate') },
    { drop: 'Trucial Oman', under: 'Trucial Oman', into: 'Trucial Oman', source: wiki('Trucial_States') },
    { drop: 'Qatar', under: 'United Kingdom of Great Britain and Ireland', into: 'Qatar', source: wiki('Qatar') },
    { carve: 'Poland', shape: survey(1930, 'East Prussia'), to: 'Germany', source: wiki('East_Prussia') },
    { set: 'Cambodia', SUBJECTO: 'France', source: wiki('French_protectorate_of_Cambodia') },
    { set: 'Cochin China', SUBJECTO: 'France', source: wiki('French_Cochinchina') },
    { carve: UK, shape: box(32, 34.4, 34.7, 35.8), to: 'Cyprus', SUBJECTO: UK, source: wiki('British_Cyprus') },
    { carve: 'Mesopotamia (GB)', shape: survey(1945, 'Jordan'), to: 'Jordan', source: wiki('Emirate_of_Transjordan') },
    { carve: 'Mesopotamia (GB)', shape: survey(1945, 'Kuwait'), to: 'Kuwait', source: wiki('Sheikhdom_of_Kuwait') },
    { set: 'Mesopotamia (GB)', NAME: 'Iraq', SUBJECTO: 'Iraq', source: wiki('Kingdom_of_Iraq') },
  ],
  1945: [
    northernIreland(UK),
    { carve: UK, shape: box(32, 34.4, 34.7, 35.8), to: 'Cyprus', SUBJECTO: UK, source: wiki('British_Cyprus') },
    { set: 'Guyana', SUBJECTO: UK, source: wiki('British_Guiana') },
    { set: 'Egypt', SUBJECTO: 'Egypt', source: wiki('Kingdom_of_Egypt') },
    ...palestine(),
  ],
  1960: [northernIreland(UK), ...palestine()],
  1994: [
    northernIreland(UK),
    { drop: '', over: [121, 23.8], into: 'Taiwan', source: wiki('Taiwan') }, // two outlines of one island
    { set: '', over: [7.6, 46.8], NAME: 'Switzerland', SUBJECTO: 'Switzerland', source: wiki('Switzerland') },
    ...palestine(),
  ],
  2012: [
    northernIreland(UK),
    { set: '', over: [7.6, 46.8], NAME: 'Switzerland', SUBJECTO: 'Switzerland', source: wiki('Switzerland') },
    { carve: 'Japan', shape: box(141.5, 45.85, 145, 51), to: 'Russia', source: wiki('Sakhalin') },
    { carve: 'Netherlands Antilles', shape: box(-71, 12, -69.6, 13), to: 'Aruba', SUBJECTO: 'Netherlands', source: wiki('Aruba') },
    { carve: 'Netherlands Antilles', shape: box(-68.6, 11.8, -68, 12.6), to: 'Bonaire', SUBJECTO: 'Netherlands', source: wiki('Bonaire') },
    { set: 'Netherlands Antilles', NAME: 'Curaçao', SUBJECTO: 'Netherlands', source: wiki('Curaçao') },
    ...palestine(),
  ],
}

/** Genoese from 1284 until France bought it in 1768. */
function corsica(carve) {
  return { carve, shape: box(8.4, 41.32, 9.7, 43.04), to: 'Genoa', source: wiki('Treaty_of_Versailles_(1768)') }
}

function northernIreland(to) {
  return { carve: 'Ireland', shape: unit('N. Ireland'), to, source: wiki('Northern_Ireland') }
}

function palestine() {
  return [
    { carve: 'Israel', shape: unit('West Bank'), to: 'West Bank', source: wiki('West_Bank') },
    { carve: 'Israel', shape: unit('Gaza'), to: 'Gaza', source: wiki('Gaza_Strip') },
  ]
}

const run = async (commands, inputs) => {
  const out = await mapshaper.applyCommands(`${commands} -o out.json format=geojson geojson-type=FeatureCollection`, inputs)
  return JSON.parse(String(Object.values(out)[0])).features.filter((f) => f.geometry)
}
const asCollection = (features) => ({ type: 'FeatureCollection', features: structuredClone(features) })
const read = (year) => {
  const topo = JSON.parse(readFileSync(file(year), 'utf8'))
  return feature(topo, Object.values(topo.objects)[0]).features
}
// Read before anything is corrected, so the order of the years doesn't matter.
const lent = new Map([1930, 1938, 1945].map((year) => [year, read(year)]))
const units = await run(`-i ${unitsShp} -filter '["West Bank","Gaza","N. Ireland"].includes(NAME)' -filter-fields NAME`, {})

const outline = (shape) => {
  if (shape.box) {
    const [w, s, e, n] = shape.box
    return [{ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[[w, s], [w, n], [e, n], [e, s], [w, s]]] } }]
  }
  const found = shape.unit
    ? units.filter((f) => f.properties.NAME === shape.unit)
    : lent.get(shape.year).filter((f) => f.geometry && f.properties.NAME === shape.name)
  if (!found.length) throw new Error(`no shape to lend for ${JSON.stringify(shape)}`)
  return found
}

/** The part of `host` inside `shape`, and what is left of it. */
async function cut(host, shape) {
  const inputs = () => ({ 'h.json': asCollection([host]), 's.json': asCollection(shape) })
  const inside = await run(
    `-i h.json -clip s.json -explode -filter '2 * this.area / this.perimeter / 1e3 > ${STRIP}'`,
    inputs(),
  )
  if (!inside.length) return undefined
  const rest = await run(`-i h.json -erase s.json -explode -filter 'this.area > 1e6' -each 'km2 = this.area / 1e6'`, inputs())
  const big = rest.filter((f) => f.properties.km2 >= CRUMB)
  // Two sources trace one border a little differently, which leaves scraps along the cut.
  const joined = await run(`-i a.json -each 'one = 1' -dissolve one -explode -each 'px = this.innerX, py = this.innerY'`, {
    'a.json': asCollection([...inside, ...rest.filter((f) => f.properties.km2 < CRUMB)]),
  })
  const cores = await run(`-i a.json -explode -each 'px = this.innerX, py = this.innerY'`, { 'a.json': asCollection(inside) })
  const taken = joined.filter((part) => cores.some(({ properties: p }) => geoContains(fixWinding(structuredClone(part)), [p.px, p.py])))
  return { taken, rest: [...big, ...joined.filter((part) => !taken.includes(part))] }
}
const merge = async (parts) =>
  (await run(`-i a.json -each 'one = 1' -dissolve one`, { 'a.json': asCollection(parts) }))[0]?.geometry ?? null

for (const [year, steps] of Object.entries(CORRECTIONS)) {
  let realms = read(year)
  const done = []
  for (const step of steps) {
    const name = step.drop ?? step.set ?? step.carve
    const hosts = realms.filter(
      (f) =>
        f.geometry &&
        (f.properties.NAME ?? '').trim() === name &&
        (!step.under || f.properties.SUBJECTO === step.under) &&
        (!step.over || geoContains(fixWinding(structuredClone(f)), step.over)),
    )
    if (!hosts.length) continue
    if (step.drop !== undefined) {
      realms = realms.filter((f) => !hosts.includes(f))
      const bare = await run(`-i d.json -erase r.json -filter 'this.area > 1e6'`, {
        'd.json': asCollection(hosts),
        'r.json': asCollection(realms.filter((f) => f.geometry)),
      })
      const into = realms.find((f) => f.geometry && f.properties.NAME === step.into)
      if (!into) throw new Error(`${year}: no ${step.into} to take over from ${name || 'the unnamed shape'}`)
      if (bare.length) into.geometry = await merge([into, ...bare])
    } else if (step.set !== undefined) {
      const { NAME = name, SUBJECTO } = step
      if (hosts.every((f) => f.properties.NAME === NAME && f.properties.SUBJECTO === SUBJECTO)) continue
      // An empty shape of the same name would shadow the real one.
      realms = realms.filter((f) => f.geometry || f.properties.NAME !== NAME)
      for (const f of hosts) f.properties = { ...f.properties, NAME, SUBJECTO, wikipedia: NAME === name ? f.properties.wikipedia : '' }
    } else {
      const taken = []
      for (const f of hosts) {
        const parts = await cut(f, outline(step.shape))
        if (!parts) continue
        taken.push(...parts.taken)
        f.geometry = await merge(parts.rest)
      }
      if (!taken.length) continue
      const to = realms.find((f) => f.geometry && f.properties.NAME === step.to)
      if (to) to.geometry = await merge([to, ...taken])
      else
        realms.push({
          type: 'Feature',
          properties: { NAME: step.to, SUBJECTO: step.SUBJECTO ?? step.to, wikipedia: '' },
          geometry: await merge(taken),
        })
      realms = realms.filter((f) => !hosts.includes(f) || f.geometry)
    }
    done.push(`${step.drop !== undefined ? 'dropped' : step.set !== undefined ? 'set' : 'carved'} ${name || 'unnamed'}`)
  }
  if (!done.length) {
    console.log(`${year}: nothing to correct`)
    continue
  }
  const out = await mapshaper.applyCommands(`-i ${year}.json -o out.json format=topojson quantization=${GRID}`, {
    [`${year}.json`]: { type: 'FeatureCollection', features: realms },
  })
  writeFileSync(file(year), String(out['out.json']))
  console.log(`${year}: ${done.join(', ')}`)
}
