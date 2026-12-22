// Puts the realm borders and the province shapes on one coastline, Natural Earth's. The two
// sources each trace their own: Historical Basemaps leaves out islands such as Zealand,
// Mallorca and Réunion, and the Chronas provinces spill into the sea and stop short of
// shores. So each shape is cut back to Natural Earth's land, and land a layer misses is
// handed, in half-degree pieces, to the nearest shape. The order of the shapes is kept, since
// public/rulers.json lists each year's holders in the order of provinces.json.
//
//   node scripts/fit-coast.mjs <ne_50m_land.shp> <topojson>...   (run by scripts/fit-coast.sh)
//
// Not safe on a file already fitted: a second run adds small islands (315,000 km² on 1938).
import { readFileSync, writeFileSync } from 'node:fs'
import mapshaper from 'mapshaper'
import { feature } from 'topojson-client'

const CELL = 0.5 // degrees: how finely missed land is shared out between neighbours
const REACH = 2 // degrees: land further than this from every shape is left out
// Rounding the output leaves strips at sea along every coast, under a kilometre wide; a real
// spill, like a province bulging into the Baltic, is many kilometres across.
const SPILL = 3 // km wide
const DETAIL = '10%' // of Natural Earth's coast points kept: about what the borders carried before
const GRID = 30_000 // steps across the world the output is rounded to, ~1 km, as before

const [landShp, ...files] = process.argv.slice(2)
if (!landShp || !files.length) throw new Error('usage: fit-coast.mjs <ne_50m_land.shp> <topojson>...')

const run = async (commands, inputs) => {
  const out = await mapshaper.applyCommands(commands, inputs)
  return JSON.parse(String(Object.values(out)[0]))
}
const asCollection = 'format=geojson geojson-type=FeatureCollection'

// Antarctica has no realm or province; dropping it here keeps every later step small.
const land = await run(
  `-i ${landShp} -explode -filter 'this.bounds[3] > -60' -simplify ${DETAIL} keep-shapes -dissolve -o land.json ${asCollection}`,
)

for (const file of files) {
  const topo = JSON.parse(readFileSync(file, 'utf8'))
  const layer = Object.keys(topo.objects)[0]
  const props = topo.objects[layer].geometries.map((g) => g.properties)
  topo.objects[layer].geometries.forEach((g, i) => (g.properties = { i }))
  const original = feature(topo, topo.objects[layer]).features

  const clipped = await run(`-i t.json -clip land.json -o c.json ${asCollection}`, { 't.json': topo, 'land.json': land })
  // Slivers under a square kilometre are noise from the two coasts meeting.
  const gaps = await run(
    `-i land.json -erase c.json -explode -filter 'this.area > 1e6' -o g.json ${asCollection}`,
    { 'land.json': land, 'c.json': clipped },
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
  const byShape = Map.groupBy(handed, (piece) => piece.properties.i)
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
      `${Math.round(spill).toLocaleString()} km² at sea, ${empty} shapes wholly at sea`,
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

/** The shape whose outline comes closest to a point, and how close, in degrees of latitude.
 *  shortcut: flat distance with longitude shrunk by cos(lat), fine over the two degrees that
 *  count; land just across the date line from a shape is left out, where hardly any sits. */
function nearest(shapes, px, py) {
  const k = Math.cos((py * Math.PI) / 180)
  let best = [-1, Infinity]
  for (const [i, f] of shapes.entries()) {
    if (!f.geometry) continue
    const [[w, s], [e, n]] = (f.box ??= extent(f.geometry))
    if (Math.hypot(Math.max(w - px, 0, px - e) * k, Math.max(s - py, 0, py - n)) >= best[1]) continue
    const rings = f.geometry.type === 'Polygon' ? f.geometry.coordinates : f.geometry.coordinates.flat()
    for (const ring of rings)
      for (let j = 1; j < ring.length; j++) {
        const d = toSegment(px, py, ring[j - 1], ring[j], k)
        if (d < best[1]) best = [i, d]
      }
  }
  return best
}

function toSegment(px, py, [ax, ay], [bx, by], k) {
  const [x, y, ux, uy] = [(px - ax) * k, py - ay, (bx - ax) * k, by - ay]
  const t = Math.max(0, Math.min(1, (x * ux + y * uy) / (ux * ux + uy * uy || 1)))
  return Math.hypot(x - t * ux, y - t * uy)
}
