// Builds public/borders/names.json: every realm name and the snapshot years it appears in,
// so the search box can look across all of time without loading every snapshot.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'borders')
const years = JSON.parse(readFileSync(join(out, 'index.json'), 'utf8'))
const seen = new Map()

for (const year of years) {
  const topo = JSON.parse(readFileSync(join(out, `${year}.json`), 'utf8'))
  const object = topo.objects[Object.keys(topo.objects)[0]]
  for (const g of object.geometries) {
    const name = g.properties?.NAME || g.properties?.SUBJECTO
    if (!name) continue
    if (!seen.has(name)) seen.set(name, new Set())
    seen.get(name).add(year)
  }
}

const names = [...seen]
  .map(([name, years]) => ({ name, years: [...years].sort((a, b) => a - b) }))
  .sort((a, b) => a.name.localeCompare(b.name))

writeFileSync(join(out, 'names.json'), JSON.stringify(names))
console.log(`names.json: ${names.length} names across ${years.length} snapshots`)
