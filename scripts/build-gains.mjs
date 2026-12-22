// Builds public/borders/gains/<year>.json: the land each realm holds at a survey that a
// realm of that name did not hold at the survey before. The map makes these glow when the
// slider crosses a survey year, so you see where a realm grew, not just that it did. A
// brand-new realm's gain is all of it. The first survey has nothing before it, so its file
// is empty.
//
//   node scripts/build-gains.mjs      (run by npm run borders and npm run coast)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import mapshaper from 'mapshaper'
import { statusOf } from '../src/status.ts'

const BORDERS = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'borders')
// Each survey redraws shared borders a little differently, leaving slivers along them that
// changed hands only on paper. Real gains are tens of kilometres across.
const WIDE = 10 // km
const GRID = 30_000 // the same rounding as the borders (fit-coast.mjs)

const years = JSON.parse(readFileSync(join(BORDERS, 'index.json'), 'utf8'))
// By the names of that year: the 1945 map draws India, which was still the British Raj.
const read = (y) => {
  const topo = JSON.parse(readFileSync(join(BORDERS, `${y}.json`), 'utf8'))
  for (const { properties: p } of Object.values(topo.objects)[0].geometries)
    if (p?.NAME) {
      p.KEY = p.NAME
      p.NAME = statusOf({ NAME: p.NAME, SUBJECTO: p.SUBJECTO || p.NAME }, y).name
    }
  return JSON.stringify(topo)
}
const empty = { type: 'Topology', objects: { gains: { type: 'GeometryCollection', geometries: [] } }, arcs: [] }

mkdirSync(join(BORDERS, 'gains'), { recursive: true })
writeFileSync(join(BORDERS, 'gains', `${years[0]}.json`), JSON.stringify(empty))

const gained = new Map()
for (const [k, year] of years.entries()) {
  if (k === 0) continue
  // Lay this survey over the one before: every patch then knows who holds it now (NAME)
  // and who held it then (WAS), and a gain is a patch whose holder changed.
  // A country that only changed its name (Burma, Myanmar) keeps the map's own name, KEY.
  const out = await mapshaper.applyCommands(
    `-i was.json name=was -dissolve NAME,KEY -rename-fields WAS=NAME,WASKEY=KEY ` +
      `-i now.json name=now -dissolve NAME,KEY ` +
      `-union target=was,now name=gains ` +
      `-filter '!!NAME && NAME !== WAS && KEY !== WASKEY' -explode ` +
      `-filter '2 * this.area / this.perimeter / 1e3 > ${WIDE}' ` +
      `-dissolve NAME -each 'km2 = Math.round(this.area / 1e6)' ` +
      `-o gains.json format=topojson quantization=${GRID}`,
    { 'was.json': read(years[k - 1]), 'now.json': read(year) },
  )
  const topo = JSON.parse(String(out['gains.json']))
  writeFileSync(join(BORDERS, 'gains', `${year}.json`), JSON.stringify(topo))
  const shapes = Object.values(topo.objects)[0].geometries
  gained.set(year, new Map(shapes.map((g) => [g.properties.NAME, g.properties.km2])))
  console.log(`${year}: ${shapes.length} realms gained land since ${years[k - 1]}`)
}

// Self-check against a gain every history book has: the Partitions of Poland handed Russia
// a quarter of a million square kilometres between the 1783 and 1800 surveys.
const russia = gained.get(1800)?.get('Russian Empire') ?? 0
if (russia < 250_000) throw new Error(`1800: Russian Empire gained ${russia} km², expected the Partitions of Poland`)
console.log(`→ ${join(BORDERS, 'gains')}`)
