// Builds public/rulers.json: who held each province in each snapshot year, with every
// ruler's name and colour. Chronas serves one ownership document per year, which is far
// more than the map needs, so only the snapshot years in public/borders/index.json are
// kept, the ruler ids are written once into a table, and a year is a plain array that runs
// in the same order as the provinces in provinces.json — naming each province in each year
// costs four times the space for nothing. 0 means nobody held it.
//
// Chronas data is CC BY-SA 4.0 (https://chronas.org) — see README.md.
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { RENAMED } from './correct-rulers.mjs'

const PUBLIC = join(dirname(fileURLToPath(import.meta.url)), '..', 'public')
const API = 'https://api.chronas.org/v1'

const get = async (url, allow404 = false) => {
  const res = await fetch(url, { headers: { 'User-Agent': 'timeatlas/0.1 (province build)' } })
  // Chronas has no ownership past the 1990s, and says so with a 404.
  if (res.status === 404 && allow404) return undefined
  if (!res.ok) throw new Error(`${url}: ${res.status}`)
  return res.json()
}
const unwrap = (doc) => doc.data ?? doc

const years = JSON.parse(readFileSync(join(PUBLIC, 'borders', 'index.json'), 'utf8'))
const meta = unwrap(await get(`${API}/metadata/ruler`))

// The order the shapes are drawn in is the order a year's holders are listed in.
const topo = JSON.parse(readFileSync(join(PUBLIC, 'provinces.json'), 'utf8'))
const order = topo.objects[Object.keys(topo.objects)[0]].geometries.map((g) => g.properties.name)
// Chronas names an owner once however many shapes share the name (islands, split lands).
const at = new Map()
const chronasName = Object.fromEntries(Object.entries(RENAMED).map(([theirs, ours]) => [ours, theirs]))
order.map((name) => chronasName[name] ?? name).forEach((name, i) => at.set(name, [...(at.get(name) ?? []), i]))

const index = new Map()
const rulers = []
const held = {}
let blank = 0

for (const year of years) {
  const doc = await get(`${API}/areas/${year}`, true)
  if (!doc) {
    blank++
    console.log(`  ${year}: no ownership published`)
    continue
  }
  const areas = unwrap(doc)
  const row = new Array(order.length).fill(0)
  let count = 0
  let unknown = 0
  for (const [province, values] of Object.entries(areas)) {
    const id = Array.isArray(values) ? values[0] : undefined
    const seats = at.get(province)
    // "XXX" is Chronas' placeholder for land nobody held, which our format writes as 0.
    if (!id || id === 'XXX') continue
    if (!seats) {
      unknown++
      continue
    }
    let slot = index.get(id)
    if (slot === undefined) {
      slot = rulers.length + 1
      index.set(id, slot)
      // [name, colour]; an id Chronas has no entry for keeps its own id as the name.
      const entry = meta[id]
      rulers.push(entry ? [entry[0], entry[1]] : [id, 'rgb(130,130,130)'])
    }
    for (const seat of seats) row[seat] = slot
    count += seats.length
  }
  held[year] = row
  console.log(`  ${year}: ${count} provinces held${unknown ? `, ${unknown} named provinces we have no shape for` : ''}`)
}

writeFileSync(join(PUBLIC, 'rulers.json'), JSON.stringify({ provinces: order.length, rulers, held }))
console.log(`rulers.json: ${rulers.length} rulers across ${years.length - blank} of ${years.length} years`)
