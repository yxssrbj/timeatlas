// Builds public/borders/gains/<year>.json: the land each realm holds at a survey that a
// realm of that name did not hold at the survey before. The map makes these glow when the
// slider crosses a survey year, so you see where a realm grew, not just that it did. A
// brand-new realm's gain is all of it. The first survey has nothing before it, so its file
// is empty. From 1816 on, gains are checked against the list of recorded transfers.
//
//   node scripts/build-gains.mjs      (run by npm run borders, coast and transfers)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import mapshaper from 'mapshaper'
import { FIRST, statusOf } from '../src/status.ts'
import { LISTED, SETTLED, codesOf, handedOver } from '../src/transfers.ts'

const BORDERS = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'borders')
// Each survey redraws shared borders a little differently, leaving slivers along them that
// changed hands only on paper. Real gains are tens of kilometres across.
const WIDE = 10 // km
// Some surveys redraw whole strips: Uruguay's border with Brazil moves 24 km out and back,
// and the widest such strip is 67 km. Without a recorded transfer a gain must be wider.
const SURE = 70 // km
// Drawn from another source than the survey before it, along today's provinces, so any strip
// between the two can be drawing alone, even where some land really was handed over nearby.
const REDRAWN = 1994
// The list can date a handover long after the map draws it: Bulgaria's of 1878 is under 1908.
const LATE = 30 // years
const GRID = 30_000 // the same rounding as the borders (fit-coast.mjs)

const years = JSON.parse(readFileSync(join(BORDERS, 'index.json'), 'utf8'))
const transfers = JSON.parse(readFileSync(join(BORDERS, '..', 'transfers.json'), 'utf8'))
// By the names of that year: the 1945 map draws India, which was still the British Raj.
const read = (y) => {
  const topo = JSON.parse(readFileSync(join(BORDERS, `${y}.json`), 'utf8'))
  for (const { properties: p } of Object.values(topo.objects)[0].geometries)
    if (p?.NAME) {
      const now = statusOf({ NAME: p.NAME, SUBJECTO: p.SUBJECTO || p.NAME }, y)
      p.KEY = p.NAME
      p.NAME = now.name
      p.UNDER = now.under.join('|')
    }
  return JSON.stringify(topo)
}
const empty = { type: 'Topology', objects: { gains: { type: 'GeometryCollection', geometries: [] } }, arcs: [] }

mkdirSync(join(BORDERS, 'gains'), { recursive: true })
writeFileSync(join(BORDERS, 'gains', `${years[0]}.json`), JSON.stringify(empty))

/** Whether a patch really changed hands, and whether the list of transfers leaves it out. */
function judge({ NAME, KEY, UNDER, WAS, WASKEY, WASUNDER, WIDTH, km2, ALL }, before, year) {
  if (year < LISTED) return { real: true }
  const codes = (names, y) => codesOf(transfers, names.filter(Boolean), y)
  const now = codes([NAME, KEY], year)
  const was = codes([WAS, WASKEY], before)
  if (year === REDRAWN && WIDTH <= SURE && km2 < ALL / 2) return { real: false }
  // Prussia, the German Empire and Germany are one realm under new names.
  if (now.some((c) => was.includes(c))) return { real: false }
  const lords = (under, y) => (under ?? '').split('|').flatMap((name) => codes([name], y))
  const [nowUnder, wasUnder] = [lords(UNDER, year), lords(WASUNDER, before)]
  // Nor does a ruler gain by being drawn as one with what it already ruled, as Iceland in 1938.
  if (now.some((c) => wasUnder.includes(c))) return { real: false }
  if (handedOver(transfers, [...was, ...wasUnder], [...now, ...nowUnder], before, year + SETTLED)) return { real: true }
  // The list leaves out peoples and kingdoms outside its system of states, such as Sokoto.
  if (!was.length && year < FIRST) return { real: true }
  const divided = [...now, ...nowUnder].some((c) => [...was, ...wasUnder].includes(c))
  const dated = handedOver(transfers, [...was, ...wasUnder], [...now, ...nowUnder], before, year + LATE)
  return { real: WIDTH > SURE && year !== REDRAWN, unlisted: now.length > 0 && was.length > 0 && !divided && !dated }
}

const gained = new Map()
for (const [k, year] of years.entries()) {
  if (k === 0) continue
  // Lay this survey over the one before: every patch then knows who holds it now (NAME)
  // and who held it then (WAS), and a gain is a patch whose holder changed.
  // A country that only changed its name (Burma, Myanmar) keeps the map's own name, KEY.
  const patches = await mapshaper.applyCommands(
    `-i was.json name=was -dissolve NAME,KEY,UNDER -rename-fields WAS=NAME,WASKEY=KEY,WASUNDER=UNDER ` +
      `-i now.json name=now -dissolve NAME,KEY,UNDER -each 'ALL = this.area / 1e6' ` +
      `-union target=was,now name=gains ` +
      `-filter '!!NAME && NAME !== WAS && KEY !== WASKEY' -explode ` +
      `-each 'WIDTH = 2 * this.area / this.perimeter / 1e3, km2 = this.area / 1e6' -filter 'WIDTH > ${WIDE}' ` +
      `-o patches.json format=topojson no-quantization`,
    { 'was.json': read(years[k - 1]), 'now.json': read(year) },
  )
  const union = JSON.parse(String(patches['patches.json']))
  const layer = Object.values(union.objects)[0]
  const unlisted = {}
  layer.geometries = layer.geometries.filter(({ properties: p }) => {
    const verdict = judge(p, years[k - 1], year)
    if (verdict.real && verdict.unlisted) ((unlisted[p.NAME] ??= {})[p.WAS] ??= 0, (unlisted[p.NAME][p.WAS] += p.km2))
    return verdict.real
  })
  const out = await mapshaper.applyCommands(
    `-i patches.json -dissolve NAME -each 'km2 = Math.round(this.area / 1e6)' ` +
      `-o gains.json format=topojson quantization=${GRID}`,
    { 'patches.json': JSON.stringify(union) },
  )
  const topo = JSON.parse(String(out['gains.json']))
  for (const { properties: p } of Object.values(topo.objects)[0].geometries)
    if (unlisted[p.NAME]) p.unlisted = Object.entries(unlisted[p.NAME]).map(([was, km2]) => [was, Math.round(km2)])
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
