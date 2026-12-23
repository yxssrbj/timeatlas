// Puts the realm borders and the province shapes on one coastline, Natural Earth's. The two
// sources each trace their own: Historical Basemaps leaves out islands such as Zealand,
// Mallorca and Réunion, and the Chronas provinces spill into the sea and stop short of
// shores. So each shape is cut back to Natural Earth's land, and coast a layer misses is
// handed, in half-degree pieces, to the nearest shape. The order of the shapes is kept, since
// public/rulers.json lists each year's holders in the order of provinces.json.
//
// A whole island the borders leave out is another matter: the nearest coast is often not its
// owner's (Copenhagen's is Sweden). It goes to the owner OWNERS or, on the late maps, Natural
// Earth names, else to the one realm around it, and with several around it stays undrawn.
//
//   node scripts/fit-coast.mjs <ne_50m_land.shp> <ne_10m_admin_0_map_units.shp> <topojson>...
//   (run by scripts/fit-coast.sh)
//
// Not safe on a file already fitted: a second run adds small islands (315,000 km² on 1938).
import { readFileSync, writeFileSync } from 'node:fs'
import { basename } from 'node:path'
import { geoContains } from 'd3-geo'
import mapshaper from 'mapshaper'
import { feature } from 'topojson-client'
import { fixWinding } from '../src/borders.ts'

const CELL = 0.5 // degrees: how finely missed land is shared out between neighbours
const REACH = 2 // degrees: land further than this from every shape is left out
// Rounding the output leaves strips at sea along every coast, under a kilometre wide; a real
// spill, like a province bulging into the Baltic, is many kilometres across.
const SPILL = 3 // km wide
const DETAIL = '10%' // of Natural Earth's coast points kept: about what the borders carried before
const GRID = 30_000 // steps across the world the output is rounded to, ~1 km, as before

const OFFSHORE = 1 // degrees: how far from its coast an island may lie to be a realm's
const AROUND = 1.8 // degrees, 200 km: a second realm this close makes an island's owner unclear
const TODAY = 1994 // from this map on, Natural Earth's present-day owners hold
const SMALL = 10_000 // km²: up to this size an island is taken to have a single owner today

/** Islands the source leaves out or gets wrong on some maps, by the box their middle lies in.
 *  `with` is a place that had the same ruler in those years, so each map's own name for it is
 *  used. Those without one stay undrawn: no realm on the map is their owner. */
const ATHENS = [22.5, 38.6]
const ANATOLIA = [32, 39.5]
const DENMARK = [9.2, 55.6]
const SWEDEN = [15, 59.5]
const FINLAND = [25, 62]
const VENICE = [12.2, 45.7]
const BRITISH_COLUMBIA = [-123, 53.5]
const BONAIRE = [-68.27, 12.2]
const VALENCIA = [-0.8, 39.5]
const SCOTLAND = [-4, 56.8]
const OWNERS = [
  { box: [9.7, 54.85, 10.95, 55.65], with: DENMARK, from: 1530, source: 'Funen' },
  { box: [9.7, 54.85, 10.95, 55.65], with: SWEDEN, to: 1500, source: 'Kalmar_Union' },
  { box: [11, 54.5, 12.8, 56.2], with: DENMARK, from: 1530, source: 'Zealand' },
  { box: [14.6, 54.9, 15.2, 55.4], with: DENMARK, from: 1600, source: 'Bornholm' },
  { box: [-7.8, 61.3, -6.2, 62.5], with: DENMARK, from: 1530, source: 'Faroe_Islands' },
  { box: [18, 56.8, 19.5, 58.1], with: SWEDEN, from: 1650, source: 'Gotland' },
  { box: [16.3, 56.1, 17.2, 57.4], with: SWEDEN, from: 1600, source: 'Öland' },
  { box: [19.3, 59.9, 20.9, 60.5], with: FINLAND, source: 'Åland' },
  { box: [-2.2, 59.8, -0.6, 60.9], with: SCOTLAND, source: 'Shetland' },
  { box: [-3.5, 58.7, -2.3, 59.4], with: SCOTLAND, source: 'Orkney' },
  { box: [21.7, 57.8, 23.5, 59.2], with: [25.3, 59.1], from: 1650, source: 'Saaremaa' },
  { box: [2.2, 39.2, 3.6, 40], with: VALENCIA, source: 'Mallorca' },
  { box: [3.7, 39.7, 4.4, 40.2], with: VALENCIA, to: 1700, source: 'Menorca' },
  { box: [3.7, 39.7, 4.4, 40.2], with: VALENCIA, from: 1815, source: 'Menorca' },
  { box: [10, 42.7, 10.5, 42.9], with: [11.3, 43.4], from: 1871, source: 'Elba' },
  { box: [7.9, 38.7, 9.9, 41.31], with: [7.7, 45], from: 1783, to: 1783, source: 'Kingdom_of_Sardinia_(1720–1861)' },
  { box: [8.4, 41.32, 9.7, 43.04], with: [2.5, 47], from: 1783, to: 1783, source: 'Treaty_of_Versailles_(1768)' },
  { box: [25.8, 38.9, 26.7, 39.45], with: ANATOLIA, to: 1900, source: 'Lesbos' },
  { box: [25.8, 38.9, 26.7, 39.45], with: ATHENS, from: 1914, source: 'Lesbos' },
  { box: [25.5, 38.1, 26.2, 38.65], to: 1530, source: 'Chios' },
  { box: [25.5, 38.1, 26.2, 38.65], with: ANATOLIA, from: 1600, to: 1900, source: 'Chios' },
  { box: [25.5, 38.1, 26.2, 38.65], with: ATHENS, from: 1914, source: 'Chios' },
  { box: [24.9, 39.7, 25.5, 40.05], with: ANATOLIA, to: 1900, source: 'Lemnos' },
  { box: [24.9, 39.7, 25.5, 40.05], with: ATHENS, from: 1914, source: 'Lemnos' },
  { box: [25.9, 37.45, 27.1, 37.85], with: ATHENS, from: 1914, source: 'Samos' },
  { box: [25.9, 37.45, 27.1, 37.85], with: ANATOLIA, from: 1530, to: 1900, source: 'Samos' },
  { box: [24.2, 36.3, 25.8, 38.05], to: 1530, source: 'Duchy_of_the_Archipelago' },
  { box: [24.2, 36.3, 25.8, 38.05], with: ATHENS, from: 1871, source: 'Cyclades' },
  { box: [22.8, 37.9, 24.7, 39.1], with: ATHENS, from: 1871, source: 'Euboea' },
  { box: [20.5, 38.55, 20.8, 38.9], to: 1815, source: 'Lefkada' },
  { box: [19.5, 37.6, 21, 39.9], with: VENICE, to: 1783, source: 'Venetian_rule_in_the_Ionian_Islands' },
  { box: [19.5, 37.6, 21, 39.9], from: 1800, to: 1815, source: 'Septinsular_Republic' },
  { box: [19.5, 37.6, 21, 39.9], with: ATHENS, from: 1871, source: 'Ionian_Islands' },
  { box: [26.5, 35.3, 28.3, 37.4], to: 1500, source: 'Hospitaller_Rhodes' },
  { box: [26.5, 35.3, 28.3, 37.4], with: ANATOLIA, from: 1530, to: 1900, source: 'Dodecanese' },
  { box: [26.5, 35.3, 28.3, 37.4], with: ATHENS, from: 1960, source: 'Dodecanese' },
  { box: [23.3, 34.7, 26.5, 35.8], with: ATHENS, from: 1914, source: 'Crete' },
  { box: [14, 35.7, 14.7, 36.2], from: 1530, to: 1800, source: 'Hospitaller_Malta' },
  { box: [14, 35.7, 14.7, 36.2], with: SCOTLAND, from: 1815, to: 1960, source: 'Crown_Colony_of_Malta' },
  { box: [145.3, 43.2, 149, 45.6], with: [100, 60], from: 1945, to: 1960, source: 'Kuril_Islands_dispute' },
  { box: [127.4, 26, 128.6, 27], with: [138, 36], from: 1880, to: 1938, source: 'Okinawa_Prefecture' },
  { box: [-137, 54.7, -130.6, 58.6], with: [-150, 63], from: 1871, source: 'Alexander_Archipelago' },
  { box: [-133.3, 51.8, -131, 54.3], with: BRITISH_COLUMBIA, from: 1871, source: 'Haida_Gwaii' },
  { box: [-123.8, 48.6, -123.1, 49], with: BRITISH_COLUMBIA, from: 1871, source: 'Gulf_Islands' },
  { box: [55.2, 26.5, 56.4, 27.05], with: [57, 28.5], from: 1871, source: 'Qeshm_Island' },
  { box: [-73.4, 18.6, -72.7, 19], with: [-72.2, 19.2], from: 1700, source: 'Gonâve_Island' },
  { box: [-64.6, 49, -61.6, 50], with: [-71.5, 47.5], from: 1871, source: 'Anticosti_Island' },
  { box: [-70.2, 12.3, -69.8, 12.7], with: BONAIRE, from: 1715, to: 1945, source: 'Aruba' },
  { box: [-70.2, 12.3, -69.8, 12.7], with: BONAIRE, from: 1994, source: 'Aruba' },
  { box: [-70.2, 11.9, -68, 12.7], from: 1960, to: 1960, source: 'Netherlands_Antilles' },
  { box: [-56.5, 46.7, -56.1, 47.2], source: 'Saint_Pierre_and_Miquelon' },
  { box: [48, 29.5, 48.5, 30], with: [47.7, 29.3], from: 1914, source: 'Bubiyan_Island' },
  { box: [48, 29.5, 48.5, 30], to: 1900, source: 'Bubiyan_Island' },
  { box: [119.3, 4.5, 120.4, 5.5], source: 'Tawi-Tawi' },
  { box: [118.1, 24.3, 118.5, 24.6], source: 'Kinmen' },
  { box: [125.4, -8.4, 125.7, -8.1], source: 'Atauro_Island' },
  { box: [-65.1, 17.6, -64.5, 18.45], from: 1960, to: 1960, source: 'United_States_Virgin_Islands' },
]
/** Natural Earth's names for realms our late maps call something else. */
const CALLED = {
  'United States of America': 'United States',
  'South Korea': 'Korea, Republic of',
  'The Bahamas': 'Bahamas',
  'United Republic of Tanzania': 'Tanzania, United Republic of',
  Myanmar: 'Burma',
}

const [landShp, unitsShp, ...files] = process.argv.slice(2)
if (!landShp || !unitsShp || !files.length)
  throw new Error('usage: fit-coast.mjs <ne_50m_land.shp> <ne_10m_admin_0_map_units.shp> <topojson>...')

const run = async (commands, inputs) => {
  const out = await mapshaper.applyCommands(commands, inputs)
  return JSON.parse(String(Object.values(out)[0]))
}
const asCollection = 'format=geojson geojson-type=FeatureCollection'

// Antarctica has no realm or province; dropping it here keeps every later step small.
const land = await run(
  `-i ${landShp} -explode -filter 'this.bounds[3] > -60' -simplify ${DETAIL} keep-shapes -dissolve -o land.json ${asCollection}`,
)
const islands = await run(
  `-i land.json -explode -each 'at=this.id, px=this.innerX, py=this.innerY, km2=this.area/1e6' -o i.json ${asCollection}`,
  { 'land.json': land },
)
const today = (await run(`-i ${unitsShp} -filter-fields ADMIN,SOVEREIGNT -o u.json ${asCollection}`)).features.map((f) => fixWinding(f))

for (const file of files) {
  const topo = JSON.parse(readFileSync(file, 'utf8'))
  const layer = Object.keys(topo.objects)[0]
  const props = topo.objects[layer].geometries.map((g) => g.properties)
  topo.objects[layer].geometries.forEach((g, i) => (g.properties = { i }))
  const original = feature(topo, topo.objects[layer]).features

  const clipped = await run(`-i t.json -clip land.json -o c.json ${asCollection}`, { 't.json': topo, 'land.json': land })
  // Provinces are so many that every island has one beside it, and they claim no ruler.
  const year = Number(/^(\d{4})\.json$/.exec(basename(file))?.[1])
  const nameless = (f) => !(props[f.properties.i].NAME || props[f.properties.i].SUBJECTO || '').trim()
  const covered = async (features) => {
    const on = await run(`-i i.json -clip c.json -each 'got=this.area/1e6' -o d.json ${asCollection}`, {
      'i.json': islands,
      'c.json': { ...clipped, features },
    })
    return new Map(on.features.map(({ properties: p }) => [p.at, p.got / p.km2]))
  }
  const [all, named] = year
    ? [await covered(clipped.features), await covered(clipped.features.filter((f) => !nameless(f)))]
    : []
  const [owned, unclear] = [[], []]
  for (const island of year ? islands.features : []) {
    const { at } = island.properties
    // A looked-up owner overrules the source. Without one, an island that is drawn, but nameless
    // or only clipped by a neighbour, may go to today's owner; one not drawn, to a realm around it.
    const known = knownOwner(island, year)
    const missing = (all.get(at) ?? 0) < 0.02
    if (!known && !missing && (named.get(at) ?? 0) >= 0.5) continue
    const i = ownerOf(island, known, original, props, year, missing)
    if (i !== undefined) owned.push({ ...island, properties: { i } })
    else if (missing || known) unclear.push(island)
  }
  const settled = new Set([...owned, ...unclear].map((f) => f.geometry))
  if (settled.size)
    clipped.features = (
      await run(`-i c.json -erase o.json -o e.json ${asCollection}`, {
        'c.json': structuredClone(clipped),
        'o.json': { type: 'FeatureCollection', features: structuredClone([...owned, ...unclear]) },
      })
    ).features

  // Slivers under a square kilometre are noise from the two coasts meeting.
  const gaps = await run(
    `-i land.json -erase c.json -explode -filter 'this.area > 1e6' -o g.json ${asCollection}`,
    {
      'land.json': { ...islands, features: islands.features.filter((f) => !settled.has(f.geometry)) },
      'c.json': clipped,
    },
  )

  // Long thin strips of missed coast would go whole to one shape, so cut them into cells.
  const cells = new Map()
  for (const gap of gaps.features) {
    const [[w, s], [e, n]] = extent(gap.geometry)
    for (let x = Math.floor(w / CELL) * CELL; x < e; x += CELL)
      for (let y = Math.floor(s / CELL) * CELL; y < n; y += CELL) cells.set(`${x},${y}`, square(x, y))
  }
  const pieces = await run(
    `-i cells.json -clip g.json -explode -filter 'this.area > 1e6' -each 'px=this.innerX, py=this.innerY, km2=this.area/1e6' -o p.json ${asCollection}`,
    { 'cells.json': { type: 'FeatureCollection', features: [...cells.values()] }, 'g.json': gaps },
  )

  let given = 0
  const handed = pieces.features.flatMap((piece) => {
    const { px, py, km2 } = piece.properties
    const [i, d] = nearest(original, px, py)
    if (d > REACH) return []
    given += km2
    piece.properties = { i }
    return [piece]
  })

  // Each shape is joined with the land handed to it on its own: dissolved all together,
  // mapshaper breaks shapes that overlap others, and Historical Basemaps has those (1920's
  // USSR is drawn over its own republics).
  const byShape = Map.groupBy([...handed, ...owned], (piece) => piece.properties.i)
  const merged = { type: 'FeatureCollection', features: [] }
  for (const shape of clipped.features) {
    const extra = byShape.get(shape.properties.i)
    if (!extra) merged.features.push(shape)
    else {
      const joined = await run(`-i s.json -dissolve i -o j.json ${asCollection}`, {
        's.json': { type: 'FeatureCollection', features: [shape, ...extra] },
      })
      merged.features.push(...joined.features)
    }
    byShape.delete(shape.properties.i)
  }
  // Land handed to a shape that lies wholly at sea becomes that shape.
  for (const [, pieces] of byShape)
    merged.features.push(
      ...(await run(`-i s.json -dissolve i -o j.json ${asCollection}`, { 's.json': { type: 'FeatureCollection', features: pieces } })).features,
    )
  const fitted = await run(`-i m.json -o f.json format=topojson quantization=${GRID}`, { 'm.json': merged })
  const fitLayer = Object.keys(fitted.objects)[0]
  const byIndex = new Map(fitted.objects[fitLayer].geometries.map((g) => [g.properties.i, g]))
  // A shape wholly at sea, with no land handed to it, keeps its place as an empty one.
  fitted.objects = {
    [layer]: {
      type: 'GeometryCollection',
      geometries: props.map((p, i) => ({ ...(byIndex.get(i) ?? { type: null }), properties: p })),
    },
  }

  // Kept as text first: mapshaper decodes a TopoJSON object it is handed, in place.
  const text = JSON.stringify(fitted)

  // Self-check: same shapes in the same order, and none of them left out at sea.
  const fit = feature(fitted, fitted.objects[layer]).features
  if (fit.length !== props.length || fit.some((f, i) => f.properties !== props[i]))
    throw new Error(`${file}: the shapes changed order`)
  const atSea = await run(
    `-i f.json -dissolve -erase land.json -explode -each 'km2=this.area/1e6, km=2*this.area/this.perimeter/1e3, at=this.innerX.toFixed(2)+","+this.innerY.toFixed(2)' -o s.json ${asCollection}`,
    { 'f.json': text, 'land.json': land },
  ).then((s) => s.features.map((f) => f.properties))
  const spill = atSea.reduce((sum, p) => sum + p.km2, 0)
  const big = atSea.filter((p) => p.km > SPILL).map((p) => `${Math.round(p.km2)} km², ${p.km.toFixed(1)} km across, at ${p.at}`)
  if (big.length) throw new Error(`${file}: still at sea: ${big.join(', ')}`)

  writeFileSync(file, text)
  const empty = fit.filter((f) => !f.geometry).length
  console.log(
    `${file}: handed ${Math.round(given).toLocaleString()} km² to the nearest shape, ` +
      `${Math.round(spill).toLocaleString()} km² at sea, ${empty} shapes wholly at sea, ` +
      `${owned.length} islands given to their owner, ${unclear.length} left undrawn`,
  )
}

function extent(geometry) {
  let [w, s, e, n] = [Infinity, Infinity, -Infinity, -Infinity]
  const walk = (c) =>
    typeof c[0] === 'number'
      ? ((w = Math.min(w, c[0])), (e = Math.max(e, c[0])), (s = Math.min(s, c[1])), (n = Math.max(n, c[1])))
      : c.forEach(walk)
  walk(geometry.coordinates)
  return [[w, s], [e, n]]
}

function square(x, y) {
  const ring = [[x, y], [x + CELL, y], [x + CELL, y + CELL], [x, y + CELL], [x, y]]
  return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [ring] } }
}

function knownOwner(island, year) {
  const { px, py } = island.properties
  const inside = ({ box: [w, s, e, n] }) => px >= w && px <= e && py >= s && py <= n
  return OWNERS.find((o) => inside(o) && year >= (o.from ?? 0) && year <= (o.to ?? Infinity))
}

/** Which shape an island the borders leave out belongs to, or undefined where it isn't clear. */
function ownerOf(island, known, shapes, props, year, missing) {
  const { px, py, km2 } = island.properties
  const nameOf = (i) => (props[i].NAME || props[i].SUBJECTO || '').trim()
  const named = (name) => {
    const i = props.findIndex((_, i) => shapes[i].geometry && nameOf(i) === (CALLED[name] ?? name))
    return i < 0 ? undefined : i
  }
  const owner = year >= TODAY && (missing || km2 < SMALL) && today.find((f) => geoContains(f, [px, py]))?.properties
  if (owner && named(owner.ADMIN) !== undefined) return named(owner.ADMIN)
  if (known?.with) {
    const i = shapes.findIndex((f) => f.geometry && geoContains(fixWinding(structuredClone(f)), known.with))
    if (i < 0) throw new Error(`${year}: nobody holds ${known.with}, so ${known.source} has no owner`)
    return i
  }
  // A territory our maps don't name on its own, such as the Falklands, goes to its sovereign.
  if (owner) return named(owner.SOVEREIGNT)
  if (known) return undefined
  if (!missing) return undefined
  // How close each realm comes; past the date line a coast is a whole turn away on paper.
  const near = new Map()
  const [[w, s], [e, n]] = extent(island.geometry)
  const wide = AROUND / Math.cos((Math.max(Math.abs(s), Math.abs(n)) * Math.PI) / 180)
  const dateLine = w < -170 || e > 170
  const beside = [...shapes.entries()].filter(([, f]) => {
    if (!f.geometry) return false
    const [[a, b], [c, d]] = (f.box ??= extent(f.geometry))
    return b <= n + AROUND && d >= s - AROUND && (dateLine || (a <= e + wide && c >= w - wide))
  })
  for (const ring of ringsOf(island.geometry))
    for (const [x, y] of ring)
      for (const turned of Math.abs(x) > 170 ? [x, x - Math.sign(x) * 360] : [x])
        for (const [i, f] of beside) {
          const d = away(f, turned, y, near.get(nameOf(i))?.[1] ?? AROUND)
          if (d < (near.get(nameOf(i))?.[1] ?? AROUND)) near.set(nameOf(i), [i, d])
        }
  const [first, second] = [...near.values()].sort((a, b) => a[1] - b[1])
  // Touching a realm, it is not an island but the far side of one cut off at the date line.
  return first && (first[1] < 0.03 || (!second && first[1] <= OFFSHORE)) ? first[0] : undefined
}

function ringsOf(g) {
  return g.type === 'Polygon' ? g.coordinates : g.coordinates.flat()
}

/** How close a shape's outline comes to a point, in degrees of latitude, if under `limit`. */
function away(f, px, py, limit) {
  const k = Math.cos((py * Math.PI) / 180)
  const [[w, s], [e, n]] = (f.box ??= extent(f.geometry))
  if (Math.hypot(Math.max(w - px, 0, px - e) * k, Math.max(s - py, 0, py - n)) >= limit) return limit
  let best = limit
  for (const ring of ringsOf(f.geometry))
    for (let j = 1; j < ring.length; j++) best = Math.min(best, toSegment(px, py, ring[j - 1], ring[j], k))
  return best
}

/** The shape whose outline comes closest to a point, and how close, in degrees of latitude.
 *  shortcut: flat distance with longitude shrunk by cos(lat), fine over the two degrees that
 *  count; land just across the date line from a shape is left out, where hardly any sits. */
function nearest(shapes, px, py) {
  let best = [-1, Infinity]
  for (const [i, f] of shapes.entries()) {
    if (!f.geometry) continue
    const d = away(f, px, py, best[1])
    if (d < best[1]) best = [i, d]
  }
  return best
}

function toSegment(px, py, [ax, ay], [bx, by], k) {
  const [x, y, ux, uy] = [(px - ax) * k, py - ay, (bx - ax) * k, by - ay]
  const t = Math.max(0, Math.min(1, (x * ux + y * uy) / (ux * ux + uy * uy || 1)))
  return Math.hypot(x - t * ux, y - t * uy)
}
