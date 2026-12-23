import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { codesOf, handedOver, landSince, transfersOf, type Transfers } from './transfers.ts'

const read = (path: string) => JSON.parse(readFileSync(new URL(`../public/${path}`, import.meta.url), 'utf8'))
const list: Transfers = read('transfers.json')
const told = (name: string, after: number, upTo: number) =>
  transfersOf(list, codesOf(list, [name], upTo), after, upTo).map((t) => `${t.sign}${t.km2 ?? '?'} ${t.text}, ${t.year}`)

test('a transfer reads from the side of the realm you picked', () => {
  assert.deepEqual(told('Bulgaria', 1938, 1945), ['+7421 from Romania, 1940'])
  assert.ok(told('Romania', 1938, 1945).includes('−7421 to Bulgaria, 1940'))
  assert.ok(told('Israel', 1945, 1950).some((t) => t.includes('Independent from the United Kingdom, 1948')))
  assert.ok(told('Dominion of Newfoundland', 1945, 1950)[0].includes('Passed from the United Kingdom to Canada'))
})

test('only what had happened by the chosen year is told', () => {
  assert.deepEqual(told('Bulgaria', 1938, 1939), [])
  assert.deepEqual(told('Uruguay', 1914, 2023), [])
})

test('places are called what they were called then', () => {
  assert.ok(told('Finland', 1938, 1945).some((t) => t.includes('to the USSR')))
  assert.ok(told('Ukraine', 2012, 2023).some((t) => t.includes('to Russia')))
})

test('rows the list files under the wrong land are put right', () => {
  assert.ok(told('United States', 1816, 1820).includes('+186488 from Spain (Florida), 1819'))
  assert.ok(told('Greece', 1860, 1870).includes('+2608 from the United Kingdom, 1864'))
  assert.ok(told('Poland', 1914, 1920).includes('+? from Germany, 1919'))
  assert.ok(told('Romania', 1914, 1920).every((t) => !t.includes('from Austria,')))
})

test('the maps’ old Congo is the Kongo kingdom, not the French colony', () => {
  assert.deepEqual(codesOf(list, ['Congo'], 1900), [])
  assert.deepEqual(codesOf(list, ['Congo'], 1960), [484])
})

test('a handover counts whichever name, ruler or land the maps drew', () => {
  const [bulgaria, romania, uruguay, brazil] = ['Bulgaria', 'Romania', 'Uruguay', 'Brazil'].map((n) => codesOf(list, [n], 1945))
  assert.ok(handedOver(list, romania, bulgaria, 1938, 1945))
  assert.ok(!handedOver(list, bulgaria, romania, 1938, 1945), 'only one way')
  assert.ok(!handedOver(list, uruguay, brazil, 1938, 1945))
})

const since = (name: string, year: number, shown: number, before: number, change?: number, unlisted?: [string, number][]) =>
  landSince(list, { names: [name], year, shown, before, change, unlisted })

test('a map that only draws a realm bigger is not called a gain', () => {
  const uruguay = since('Uruguay', 1994, 1994, 1960, 11_851)
  assert.deepEqual(uruguay.told, [])
  assert.match(uruguay.note!, /1994 map draws it 12,000 km² bigger than the 1960 one, but no transfer is recorded/)
  assert.equal(since('Uruguay', 1994, 1994, 1960, 0).note, undefined)
})

test('what the list cannot settle is said to be unchecked', () => {
  assert.match(since('Russian Empire', 1800, 1800, 1783, 309_569).note!, /starts in 1816/)
  assert.match(since('Sokoto Caliphate', 1880, 1880, 1871, 50_000).note!, /doesn’t cover this place/)
  assert.match(since('Poland', 1945, 1945, 1938, -68_791, [['Germany', 87_000]]).note!, /also shows 87,000 km² from Germany, which the list leaves out/)
})

test('before the list starts, a realm drawn the same says so', () => {
  assert.equal(since('France', 1700, 1700, 1650, 0).note, 'The 1700 map draws it about the same as the 1650 one.')
})

test('a transfer still to come is not denied', () => {
  // The map of 1943 is the one drawn for 1945, after Japan had lost Korea and Taiwan.
  assert.deepEqual(since('Japan', 1943, 1945, 1938, -300_000), { from: 1938, covered: true, told: [], note: undefined })
})

test('a place the list leaves out says so, even when the maps agree', () => {
  assert.match(since('Congo', 1900, 1900, 1880).note!, /doesn’t cover this place/)
})

test('losing a colony to independence reads as one', () => {
  assert.ok(told('France', 1960, 1970).includes('−2381741 as Algeria became independent, 1962'))
  assert.ok(told('United States', 1900, 1914).includes('+? from the United Kingdom (part of Canada), 1903'))
})

test('the count starts where the list does', () => {
  assert.equal(since('Russian Empire', 1800, 1800, 1783).from, 1783)
  assert.equal(since('France', 1850, 1871, 1815).from, 1816)
  assert.equal(since('France', 1945, 1945, 1938).from, 1938)
})

type Shape = { properties: { NAME: string; km2: number; unlisted?: [string, number][] } }
const glow = (year: number) =>
  new Map((Object.values(read(`borders/gains/${year}.json`).objects)[0] as { geometries: Shape[] }).geometries.map((g) => [g.properties.NAME, g.properties]))

test('a border strip the maps only redrew does not glow', () => {
  for (const year of [1930, 1938, 1945, 1960, 1994])
    for (const name of ['Uruguay', 'Panama', 'Switzerland']) assert.ok(!glow(year).has(name), `${name} ${year}`)
})

test('a realm that only changed its name does not glow', () => {
  for (const [year, name] of [[1914, 'German Empire'], [1900, 'Brazil'], [1994, 'Russia'], [1920, 'Iran']] as const)
    assert.ok((glow(year).get(name)?.km2 ?? 0) < 400_000, `${name} ${year}: ${glow(year).get(name)?.km2}`)
})

test('land really won still glows, and what the list lacks is named', () => {
  assert.ok(glow(1945).get('Bulgaria')!.km2 > 5000, 'Southern Dobruja')
  assert.ok(glow(1800).get('Russian Empire')!.km2 > 250_000, 'before the list starts')
  assert.ok(glow(1914).get('French West Africa')!.km2 > 1e6, 'from peoples the list leaves out')
  const [from, km2] = glow(1945).get('Poland')!.unlisted![0]
  assert.equal(from, 'Germany')
  assert.ok(km2 > 80_000)
})
