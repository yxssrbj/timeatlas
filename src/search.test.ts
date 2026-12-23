import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { Breakthrough } from './breakthroughs.ts'
import type { City } from './cities.ts'
import type { Battle, War } from './conflicts.ts'
import { findable, keyAt, lookup, match, nearestYear, placePerson, recordedYear, yearSuggestion, type Findable } from './search.ts'

const index = [
  { name: 'France', years: [1900, 1914, 1945] },
  { name: 'Kingdom of France', years: [1500, 1600, 1700] },
  { name: 'French West Africa', years: [1914, 1945] },
  { name: 'Ottoman Empire', years: [1500, 1700, 1914] },
]

const none = { battles: [], wars: [], cities: [], finds: [] }
const matchRealms = (realms: Findable[], query: string, near: number) =>
  match(lookup({ ...none, realms }), query, near).map((hit) => {
    assert.ok(hit.kind === 'realm')
    return hit
  })

const battle = (name: string, year: number, fame: number) => ({ id: name + year, name, year, fame }) as Battle
const war = (name: string, from: number, to?: number) => ({ id: name + from, name, from, to }) as War
const ours = lookup({
  realms: [{ name: 'Mexico', years: [1900, 1945] }],
  battles: [
    battle('Battle of Verdun', 1792, 16),
    battle('Battle of Verdun', 1916, 71),
    battle('Battle of Waterloo', 1815, 95),
    battle('Siege of Paris', 1870, 60),
  ],
  wars: [war('World War I', 1914, 1918), war('Luso–Bijapuri War', 1654, 1655), war('Karen conflict', 1949)],
  cities: [
    { id: 'a', name: 'Paris', lon: 2, lat: 48, from: -300, pop: 2_100_000 },
    { id: 'b', name: 'Mérida', lon: -89, lat: 20, from: 1542, pop: 900_000 },
    { id: 'c', name: 'Constantinople', lon: 29, lat: 41, from: 330, to: 1922 },
    { id: 'd', name: 'Mexico City', lon: -99, lat: 19, from: 1521, pop: 9_000_000 },
    { id: 'e', name: 'Babylon', lon: 44, lat: 32, to: -141 },
    { id: 'f', name: 'Assur', lon: 43, lat: 35 },
  ] as City[],
  finds: [
    { name: 'The telephone', year: 1876, article: 'Telephone', story: 'Alexander Graham Bell called Watson.' },
    { name: 'First voyage around the world', year: 1522, article: 'Magellan expedition', story: 'Five ships.' },
  ] as Breakthrough[],
})
const found = (query: string, near = 1700) =>
  match(ours, query, near).map((h) => `${h.label}, ${'year' in h ? h.year : ''}, ${h.note}`)

test('battles are found by the place they were fought, the best known first', () => {
  assert.deepEqual(found('verdun'), [
    'Battle of Verdun, 1916, battle · 1916',
    'Battle of Verdun, 1792, battle · 1792',
  ])
  assert.deepEqual(found('verdun 1792'), ['Battle of Verdun, 1792, battle · 1792'])
})

test('wars open in the year they began', () => {
  assert.deepEqual(found('world war'), ['World War I, 1914, war · 1914–1918'])
  assert.deepEqual(found('karen'), ['Karen conflict, 1949, war · from 1949'])
})

test('a year finds what was fought, begun or invented in it', () => {
  assert.deepEqual(found('1815'), ['Battle of Waterloo, 1815, battle · 1815'])
  assert.deepEqual(found('1876'), ['The telephone, 1876, breakthrough · 1876'])
})

test('inventions are found by name, article or who was behind them', () => {
  assert.equal(found('telephone')[0], 'The telephone, 1876, breakthrough · 1876')
  assert.equal(found('magellan')[0], 'First voyage around the world, 1522, breakthrough · 1522')
  assert.equal(found('graham bell')[0], 'The telephone, 1876, breakthrough · 1876')
  // Only whole words of a story count, or "all" would find "called".
  assert.deepEqual(found('alled'), [])
})

test('a city opens in the year you are in, or the nearest it is recorded in', () => {
  assert.equal(found('paris', 1700)[0], 'Paris, 1700, city')
  assert.equal(found('paris', 1700)[1], 'Siege of Paris, 1870, battle · 1870')
  assert.deepEqual(found('constantinople', 2000), ['Constantinople, 1922, city · recorded until 1922'])
  assert.deepEqual(found('mexico', 1500), [
    'Mexico, 1900, on the map 1900–1945',
    'Mexico City, 1521, city · recorded from 1521',
  ])
})

test('a city gone before the map starts, or that we cannot say still stood, is not offered', () => {
  assert.deepEqual(found('babylon'), [])
  assert.deepEqual(found('assur'), [])
})

test('accents and dashes do not have to be typed', () => {
  assert.equal(found('merida')[0], 'Mérida, 1700, city · recorded from 1542')
  assert.equal(found('luso bijapuri war')[0], 'Luso–Bijapuri War, 1654, war · 1654–1655')
})

const time = (year: number, precision: number, rank = 'normal') => ({
  rank,
  mainsnak: { datavalue: { value: { time: `+${year}-01-01T00:00:00Z`, precision } } },
})

test('a birth counts only when its year is recorded', () => {
  assert.equal(recordedYear([time(1769, 11)]), 1769)
  // Precision 7 and 8 are "some time that century" and "that decade".
  assert.equal(recordedYear([time(1600, 7)]), undefined)
  assert.equal(recordedYear([time(1600, 8)]), undefined)
  assert.equal(recordedYear([]), undefined)
  assert.equal(recordedYear([{ rank: 'normal', mainsnak: {} }]), undefined)
})

test('a birth year sources disagree on is no answer, unless one is preferred', () => {
  assert.equal(recordedYear([time(1768, 9), time(1769, 9)]), undefined)
  assert.equal(recordedYear([time(1768, 9), time(1769, 11, 'preferred')]), 1769)
  assert.equal(recordedYear([time(1768, 9, 'deprecated'), time(1769, 9)]), 1769)
})

test('a bare year in range becomes a jump', () => {
  assert.equal(yearSuggestion('1683', 2026)?.year, 1683)
  assert.equal(yearSuggestion(' 1683 ', 2026)?.year, 1683)
})

test('years outside the map are not offered', () => {
  assert.equal(yearSuggestion('1200', 2026), undefined)
  assert.equal(yearSuggestion('3000', 2026), undefined)
  assert.equal(yearSuggestion('16833', 2026), undefined)
})

test('exact name beats prefix beats contains', () => {
  assert.deepEqual(
    matchRealms(index, 'france', 1700).map((s) => s.label),
    ['France', 'Kingdom of France'],
  )
})

test('a partial name still finds it', () => {
  assert.deepEqual(
    matchRealms(index, 'ottom', 1700).map((s) => s.label),
    ['Ottoman Empire'],
  )
})

test('a match lands on the snapshot nearest where you already are', () => {
  assert.equal(matchRealms(index, 'ottoman', 1890)[0].year, 1914)
  assert.equal(matchRealms(index, 'ottoman', 1600)[0].year, 1500)
})

test('one letter is not a search', () => {
  assert.deepEqual(matchRealms(index, 'f', 1700), [])
})

test('nearestYear picks the closest snapshot', () => {
  assert.equal(nearestYear([1500, 1700, 1914], 1690), 1700)
})

test('places are found by every name they had, in the years they had it', () => {
  const surveys = [1914, 1938, 1945, 1960]
  const all = findable(
    [
      { name: 'Israel', years: [1945, 1960], reach: { 1945: [28_000], 1960: [21_000] } },
      { name: 'Ghana', years: [1945, 1960], reach: { 1945: [238_000], 1960: [238_000] } },
      { name: 'India', years: [1945, 1960], reach: { 1945: [3_100_000], 1960: [3_200_000] } },
      { name: 'Pakistan', years: [1945, 1960], reach: { 1945: [870_000], 1960: [870_000] } },
      { name: 'France', years: surveys },
    ],
    surveys,
    1965,
  )
  const hit = (query: string, near: number) => matchRealms(all, query, near)[0]
  assert.deepEqual([hit('israel', 1900).year, hit('israel', 1950).year], [1948, 1950])
  assert.equal(hit('israel', 1900).note, 'on the map 1948–1965')
  assert.deepEqual([hit('gold coast', 1960).name, hit('gold coast', 1960).year], ['Ghana', 1956])
  // Two shapes under one name are one result, which picks the larger.
  assert.equal(matchRealms(all, 'british raj', 1946).length, 1)
  assert.equal(hit('british raj', 1946).name, 'India')
  // Before the table starts, only the survey years count.
  assert.deepEqual(all.find((e) => e.name === 'France')!.years.slice(0, 3), [1914, 1918, 1919])
  assert.equal(keyAt(all.find((e) => e.name === 'France')!, 1914), 'France')
})

test('a person is placed where and when they were born, or died if that was too early', async (t) => {
  const item = (id: string) => ({ rank: 'normal', mainsnak: { datavalue: { value: { id } } } })
  const claims: Record<string, unknown[]> = {
    'Q1 P19': [item('Q10')], 'Q1 P569': [time(1769, 11)],
    'Q2 P19': [item('Q10')], 'Q2 P569': [time(1452, 11)], 'Q2 P20': [item('Q10')], 'Q2 P570': [time(1519, 11)],
    // Two birthplaces on record is no answer.
    'Q3 P19': [item('Q10'), item('Q11')], 'Q3 P569': [time(1800, 11)],
  }
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    const q = new URL(url).searchParams
    const [entity, property] = [q.get('entity')!, q.get('property')!]
    return Response.json(
      q.get('action') === 'wbgetclaims'
        ? { claims: { [property]: claims[`${entity} ${property}`] ?? [] } }
        : { query: { pages: { 5: { entityterms: { label: ['Ajaccio'] }, coordinates: [{ lon: 8.7, lat: 41.9 }] } } } },
    )
  })
  const at = { name: 'Ajaccio', lon: 8.7, lat: 41.9 }
  assert.deepEqual(await placePerson('Q1', 'Napoleon', 2026), { ...at, year: 1769, note: 'Napoleon was born at Ajaccio in 1769.' })
  assert.deepEqual(await placePerson('Q2', 'Leonardo', 2026), { ...at, year: 1519, note: 'Leonardo died at Ajaccio in 1519.' })
  assert.equal(await placePerson('Q3', 'Someone', 2026), undefined)
})

test('Wikidata turning a request down is an error, not an empty answer', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ error: { code: 'too-busy' } }))
  await assert.rejects(placePerson('Q1', 'Napoleon', 2026), /too-busy/)
})
