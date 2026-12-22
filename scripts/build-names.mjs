// Builds public/borders/names.json: every realm name, the snapshot years it appears in, so
// the search box can look across all of time without loading every snapshot, and its reach
// in each: [home km², km² with the realms that answer to it, how many answer to it]. From
// 1918 on it is [home km²] and the map's ruler, and the app adds up the rest year by year.
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import mapshaper from 'mapshaper'
import { feature } from 'topojson-client'
import { FIRST } from '../src/status.ts'

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'borders')
const years = JSON.parse(readFileSync(join(out, 'index.json'), 'utf8'))

// The source calls one overlord by several names: in 1914 Egypt answers to "United Kingdom
// of Great Britain and Ireland" and British India to "United Kingdom". Names on a line mean
// the same realm; a label on it goes to whichever of them holds the most home land that
// year. Labels that still match no realm are printed at the end, to check this list by.
const SAME = [
  ['United Kingdom of Great Britain and Ireland', 'United Kingdom', 'UK', 'Great Britain', 'England and Ireland', 'England'],
  ['Spain', 'Spanish Habsburg'],
  ['Dutch Republic', 'Netherlands', 'Neterlands', 'Batavian Republic'],
  ['Denmark-Norway', 'Denmark', 'Danemark'],
  ['Austrian Empire', 'Austria', 'Habsburg Austria'],
  ['Russian Empire', 'Russia'],
  ['Sardinia-Piedmont', 'Savoy-Piedmont'],
  ['North German Confederation', 'Germany'],
  ['Kingdom of Italy', 'Italy'],
  ['Kingdom of Brazil', 'Brazil'],
  ['United States', 'United States of America', 'USA'],
]

/** Merged before measuring: the source draws 1920's USSR over itself, and adding up its
 *  pieces would count that land twice. */
async function km2(shapes) {
  const done = await mapshaper.applyCommands(
    `-i a.json -dissolve2 -each 'km2 = this.area / 1e6' -o b.json format=json`,
    { 'a.json': { type: 'FeatureCollection', features: structuredClone(shapes) } },
  )
  return Math.round(JSON.parse(String(done['b.json'])).reduce((sum, row) => sum + row.km2, 0))
}

const seen = new Map()
const unmatched = new Map()

for (const year of years) {
  const topo = JSON.parse(readFileSync(join(out, `${year}.json`), 'utf8'))
  const { features } = feature(topo, topo.objects[Object.keys(topo.objects)[0]])
  const nameOf = (f) => f.properties.NAME || f.properties.SUBJECTO
  for (const f of features) {
    if (!nameOf(f)) continue
    if (!seen.has(nameOf(f))) seen.set(nameOf(f), { years: new Set(), reach: {}, under: {} })
    seen.get(nameOf(f)).years.add(year)
  }

  // Blank names are land the source left unlabelled, not a realm with a reach.
  const drawn = Map.groupBy(features.filter((f) => f.geometry && nameOf(f)?.trim()), nameOf)
  const home = new Map()
  for (const [name, shapes] of drawn) home.set(name, await km2(shapes))

  if (year >= FIRST) {
    for (const [name, own] of home) {
      seen.get(name).reach[year] = [own]
      const lord = drawn.get(name)[0].properties.SUBJECTO?.trim()
      if (lord && lord !== name) seen.get(name).under[year] = lord
    }
    continue
  }

  const overlord = (label) => {
    const names = (SAME.find((group) => group.includes(label)) ?? [label]).filter((n) => home.has(n))
    return names.sort((a, b) => home.get(b) - home.get(a))[0]
  }
  const subjects = new Map()
  for (const [name, shapes] of drawn)
    for (const f of shapes) {
      const label = f.properties.SUBJECTO?.trim()
      if (!label || label === name) continue
      const lord = overlord(label)
      if (!lord) unmatched.set(label, (unmatched.get(label) ?? new Set()).add(year))
      else if (lord !== name) subjects.set(lord, [...(subjects.get(lord) ?? []), f])
    }

  for (const [name, own] of home) {
    const under = subjects.get(name)
    seen.get(name).reach[year] = under
      ? [own, await km2([...drawn.get(name), ...under]), new Set(under.map(nameOf)).size]
      : [own, own, 0]
  }
}

const names = [...seen]
  .map(([name, { years, reach, under }]) => ({
    name,
    years: [...years].sort((a, b) => a - b),
    reach,
    ...(Object.keys(under).length && { under }),
  }))
  .sort((a, b) => a.name.localeCompare(b.name))

// Self-check against sizes that are well known: France's empire was about 11 million km² in
// 1914, and the Soviet Union about 21 million in 1920, not the 40 its overlapping pieces add to.
const within = (name, year, slot, low, high) => {
  const got = seen.get(name)?.reach[year]?.[slot]
  if (!(got > low && got < high)) throw new Error(`${name} in ${year}: ${got} km², expected ${low}–${high}`)
}
within('France', 1914, 1, 10e6, 12.5e6)
within('USSR', 1920, 0, 18e6, 23e6)

writeFileSync(join(out, 'names.json'), JSON.stringify(names))
console.log(`names.json: ${names.length} names across ${years.length} snapshots`)
for (const [label, when] of unmatched) console.log(`  no realm for overlord "${label}" in ${[...when].join(', ')}`)
