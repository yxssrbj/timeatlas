import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { geoArea, geoBounds, geoCentroid, geoContains } from 'd3-geo'
import { feature } from 'topojson-client'
import type { Feature, FeatureCollection } from 'geojson'
import { fixWinding } from './borders.ts'
import { inBounds, toneAcross } from './provinces.ts'

const toneOn = (colour?: string, ground?: number[], shade?: number) => toneAcross([{ colour, ground, shade }])

const read = (file: string) => JSON.parse(readFileSync(new URL(`../public/${file}`, import.meta.url), 'utf8'))

test("Chronas' placeholder ruler XXX is stored as nobody, not as a ruler", () => {
  const { rulers }: { rulers: [string, string][] } = read('rulers.json')
  assert.deepEqual(rulers.filter(([name]) => name === 'XXX'), [])
})

test('province names go dark on light provinces and light on dark ones', async () => {
  assert.equal(toneOn('rgb(255,214,0)'), 'on-light') // Mamluk yellow
  assert.equal(toneOn('rgb(233,155,81)'), 'on-light') // Yemen orange
  assert.equal(toneOn('rgb(60,40,150)'), 'on-dark') // deep purple
  assert.equal(toneOn('rgb(104,30,20)'), 'on-dark') // dark red
  assert.equal(toneOn(undefined), 'on-dark') // nobody held it: dark unclaimed land
})

test('an empty province takes its tone from the country colour underneath', async () => {
  assert.equal(toneOn(undefined, [174, 152, 104]), 'on-light') // Tindouf on Morocco's tan
  assert.equal(toneOn(undefined, [60, 60, 55]), 'on-dark')
  assert.equal(toneOn('rgb(255,214,0)', [40, 40, 40]), 'on-light') // yellow stays light over dark land
})

test("near the screen's edge, the paper's dark rim counts toward the ground", async () => {
  const tan = 'rgb(230,231,62)'
  assert.equal(toneOn(tan, [150, 140, 120]), 'on-light')
  assert.equal(toneOn(tan, [150, 140, 120], 0.5), 'on-dark') // half-darkened by the rim
})

test('a long name takes its tone from all the ground it crosses', async () => {
  const yellow = { colour: 'rgb(255,214,0)' }
  const purple = { colour: 'rgb(60,40,150)' }
  assert.equal(toneAcross([yellow, purple, purple, purple]), 'on-dark')
  assert.equal(toneAcross([yellow, yellow, yellow, purple]), 'on-light')
})

test('shapes that share a name share its owner, in every year', () => {
  const topo = read('provinces.json')
  const names: string[] = topo.objects.provinces.geometries.map((g: { properties: { name: string } }) => g.properties.name)
  const { held }: { held: Record<string, number[]> } = read('rulers.json')
  // Chronas calls two lands Nis; Bulgaria's was never Serbia's (scripts/correct-rulers.mjs).
  const split = new Set<string>()
  for (const row of Object.values(held)) {
    const owner = new Map<string, number>()
    names.forEach((name, i) => {
      if (name !== 'Nis' && owner.has(name) && owner.get(name) !== row[i]) split.add(name)
      owner.set(name, row[i])
    })
  }
  assert.deepEqual([...split], [])
})

const shapesOf = (file: string): Feature[] => {
  const topo = read(file)
  const { features } = feature(topo, Object.values(topo.objects)[0] as never) as unknown as FeatureCollection
  return features.map((f) => (f.geometry ? fixWinding(f) : f))
}
const modern = () => {
  const { rulers, held }: { rulers: [string, string][]; held: Record<string, number[]> } = read('region-rulers.json')
  const regions = shapesOf('regions.json')
  return { regions, ownerOf: (year: number, i: number) => rulers[held[year][i] - 1]?.[0] }
}

test('modern provinces are the real ones, each held by its country', () => {
  const { regions, ownerOf } = modern()
  for (const [place, point, name, owners] of [
    ['Timimoun', [0.2, 28.5], 'Adrar', { 1994: 'Algeria', 2012: 'Algeria' }],
    ['Atar', [-10.3, 20.8], 'Adrar', { 1994: 'Mauritania', 2012: 'Mauritania' }],
    ['Munich', [11.6, 48.1], 'Bavaria', { 1994: 'Germany', 2012: 'Germany' }],
    ['Flores', [-89.9, 16.9], 'Petén', { 1994: 'Guatemala', 2012: 'Guatemala' }],
    ['Sarajevo', [18.4, 43.8], undefined, { 1994: 'Bosnia and Herzegovina', 2012: 'Bosnia and Herzegovina' }],
    ['Simferopol', [34.1, 45], 'Crimea', { 1994: 'Ukraine', 2012: 'Ukraine' }],
    ['Juba', [31.5, 4.8], undefined, { 1994: 'Sudan', 2012: 'South Sudan' }],
    // Our source draws these in a neighbour: Tajikistan, China, Iran, India.
    ['Batken', [70.8, 40], 'Batken', { 1994: 'Kyrgyzstan', 2012: 'Kyrgyzstan' }],
    ['Gangtok', [88.6, 27.4], 'Sikkim', { 1994: 'India', 2012: 'India' }],
    ['Nakhchivan', [45.4, 39.2], undefined, { 1994: 'Azerbaijan', 2012: 'Azerbaijan' }],
    ['Rangpur', [89.2, 25.7], 'Rangpur', { 1994: 'Bangladesh', 2012: 'Bangladesh' }],
    ['Laayoune', [-13, 27.1], undefined, { 1994: 'Western Sahara', 2012: 'Western Sahara' }],
    ['Tan-Tan', [-10.9, 28.4], undefined, { 1994: 'Morocco', 2012: 'Morocco' }],
    ['Singapore', [103.8, 1.35], undefined, { 1994: 'Singapore', 2012: 'Singapore' }],
    ['Dili', [125.8, -8.8], undefined, { 1994: 'Indonesia', 2012: 'East Timor' }],
    ['Hebron', [35.1, 31.5], undefined, { 1994: 'West Bank', 2012: 'West Bank' }],
  ] as [string, [number, number], string | undefined, Record<number, string>][]) {
    const i = regions.findIndex((f) => f.geometry && geoContains(f, point))
    if (name) assert.equal(regions[i]?.properties!.name, name, place)
    for (const [year, owner] of Object.entries(owners)) assert.equal(ownerOf(Number(year), i), owner, `${place} in ${year}`)
  }
})

test('every modern province has an owner and sits inside it on the country map', () => {
  const { regions, ownerOf } = modern()
  const middles = regions.map((f) => (f.geometry ? geoCentroid(f) : undefined))
  for (const year of [1994, 2012]) {
    const realms = shapesOf(`borders/${year}.json`).filter((f) => f.geometry)
    const drawn = new Set(realms.map((f) => f.properties!.NAME))
    const boxes = realms.map((f) => geoBounds(f))
    const wrong: string[] = []
    regions.forEach((f, i) => {
      if (!f.geometry) return
      const owner = ownerOf(year, i)
      if (!owner) return wrong.push(`${f.properties!.name}: nobody`)
      const at = middles[i]!
      if (!drawn.has(owner)) return wrong.push(`${f.properties!.name}: ${owner}, not on the map`)
      // Ceuta and the like, under about 25 km², are lost in the map's rounding.
      if (geoArea(f) * 6371 ** 2 < 25 || !geoContains(f, at)) return
      const under = realms.filter((r, j) => inBounds(boxes[j], at) && geoContains(r, at)).map((r) => r.properties!.NAME)
      if (under.join() !== owner) wrong.push(`${f.properties!.name}: ${owner}, drawn in ${under}`)
    })
    assert.deepEqual(wrong, [], `${year}`)
  }
})

test('no state still holds land long after it ended', () => {
  const { rulers, held }: { rulers: [string, string][]; held: Record<string, number[]> } = read('rulers.json')
  const ended: [string, number][] = [
    ['Mughal', 1857], ['Bengal Sultanate', 1576], ['毛利', 1871], ['Uesugi', 1871], ['Spanish Empire', 1900],
    ['austria-hungary', 1918], ['Ottoman Empire', 1922], ['Bukhara', 1920], ['Russia', 1922], ['Serbia and Montenegro', 1900], ['Persia', 1935],
  ]
  const late = ended.flatMap(([name, end]) =>
    [1914, 1920, 1930, 1938, 1945, 1960].filter((year) => year > end && held[year].some((slot) => rulers[slot - 1]?.[0] === name)).map((year) => `${name} in ${year}`),
  )
  assert.deepEqual(late, [])
})

test('provinces Chronas gives to the wrong country from 1914 on are put right', () => {
  const { rulers, held }: { rulers: [string, string][]; held: Record<string, number[]> } = read('rulers.json')
  const shapes = shapesOf('provinces.json')
  for (const [place, point, name, owners] of [
    ['Kabul', [69.2, 34.6], undefined, { 1914: 'Emirate of Afghanistan', 1960: 'Kingdom of Afghanistan' }],
    ['Peshawar', [71.6, 34], undefined, { 1914: 'United Kingdom', 1960: 'Pakistan' }],
    ['Flores', [-89.9, 16.9], undefined, { 1914: 'Guatemala', 1960: 'Guatemala' }],
    ['Sivas', [37, 39.7], undefined, { 1914: 'Ottoman Empire', 1930: 'Turkey', 1960: 'Turkey' }],
    ['Brno', [16.6, 49.2], undefined, { 1914: 'austria-hungary', 1920: 'Czechoslovakia', 1938: 'Czechoslovakia' }],
    ['Vienna', [16.3, 48.3], undefined, { 1920: 'Austria', 1938: 'ALEMANIA NAZImo', 1960: 'Austria' }],
    ['Khiva', [60.4, 41.4], undefined, { 1930: 'Union of Soviet Socialist Republics' }],
    ['Halifax', [-63.3, 44.9], undefined, { 1914: 'Canada', 1960: 'Canada' }],
    ['Asmara', [38.9, 15.3], undefined, { 1914: 'Italy', 1945: 'United Kingdom', 1960: 'Ethiopia' }],
    ['Tripoli', [13.2, 32.6], undefined, { 1938: 'Italy', 1945: 'United Kingdom', 1960: 'Libya' }],
    ['Sabha', [14.4, 27], undefined, { 1945: 'France' }],
    ['Lae', [146.5, -6.9], undefined, { 1960: 'Australia' }],
    ['Sofia', [23.3, 42.6], undefined, { 1914: 'Bulgaria', 1960: 'Bulgaria' }],
    ['Leskovac', [21.9, 43], undefined, { 1914: 'Serbia', 1960: 'Yugoslavia' }],
    // Chronas' Adrar is far north of the real one, on Tiris Zemmour.
    ['Zouerat', [-9.4, 24.5], 'Tiris Zemmour', { 1914: 'France', 1960: 'Mauritania' }],
  ] as [string, [number, number], string | undefined, Record<number, string>][]) {
    const i = shapes.findIndex((f) => f.geometry && geoContains(f, point))
    if (name) assert.equal(shapes[i]?.properties!.name, name, place)
    for (const [year, owner] of Object.entries(owners)) assert.equal(rulers[held[year][i] - 1]?.[0], owner, `${place} in ${year}`)
  }
})
