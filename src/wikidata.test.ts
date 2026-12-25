import { test } from 'node:test'
import assert from 'node:assert/strict'
import { couldBeRealm, loadSummaries, rulersAt } from './wikidata.ts'

test('picks the ruler whose reign covers the year', () => {
  const all = [
    { name: 'Early', from: 1600, to: 1650, rank: 1 },
    { name: 'Right', from: 1650, to: 1700, rank: 1 },
    { name: 'Late', from: 1700, to: 1750, rank: 1 },
  ]
  assert.deepEqual(
    rulersAt(all, 1680).map((r) => r.name),
    ['Right'],
  )
})

test('open-ended reigns still match', () => {
  assert.deepEqual(
    rulersAt([{ name: 'Still reigning', from: 1950, rank: 1 }], 2000).map((r) => r.name),
    ['Still reigning'],
  )
})

test('shows nobody when dates are on record but none cover the year', () => {
  const all = [
    { name: 'Dated', from: 1600, to: 1650, rank: 1 },
    { name: 'Undated', rank: 1 },
  ]
  assert.deepEqual(rulersAt(all, 1900), [])
})

test('falls back to undated entries only when no dates exist at all', () => {
  assert.deepEqual(
    rulersAt([{ name: 'Undated', rank: 1 }], 1900).map((r) => r.name),
    ['Undated'],
  )
})

test('drops duplicates and caps the list', () => {
  const all = Array.from({ length: 9 }, (_, i) => ({ name: `R${i % 2}`, rank: 1 }))
  assert.deepEqual(rulersAt(all, 1700).map((r) => r.name), ['R0', 'R1'])
})

test('a sovereign outranks a minister reigning the same year', () => {
  const all = [
    { name: 'Vizier', from: 1695, to: 1702, rank: 2 },
    { name: 'Sultan', from: 1695, to: 1703, rank: 1 },
  ]
  assert.deepEqual(
    rulersAt(all, 1700).map((r) => r.name),
    ['Sultan', 'Vizier'],
  )
})

test('a match that cannot have existed that year is refused', () => {
  // Wikipedia's first hit for "Illinois" is the US state, founded in 1818.
  assert.equal(couldBeRealm({ description: 'state of the United States', born: 1818 }, 1700), false)
  assert.equal(couldBeRealm({ description: 'empire', born: 1302, died: 1922 }, 1700), true)
  assert.equal(couldBeRealm({ description: 'khanate', born: 1511, died: 1920 }, 1500), false)
})

test('a match of the wrong kind is refused, whatever its dates', () => {
  for (const description of [
    'nearly extinct Australian Aboriginal language',
    'Latin poem by Horace',
    'privately owned island in Fiji',
    'Wikimedia disambiguation page',
    'Italian city and municipality',
  ])
    assert.equal(couldBeRealm({ description }, 1700), false, description)
})

test('peoples with no dates and a plain description are kept', () => {
  for (const description of [
    'Aboriginal people indigenous to southern Queensland',
    'ethnic group',
    'plateau region in west China',
    '',
  ])
    assert.equal(couldBeRealm({ description }, 1700), true, description)
})

test('summaries for many items come from one lookup each at Wikidata and Wikipedia', async (t) => {
  const asked: string[] = []
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    asked.push(new URL(url).hostname)
    return Response.json(
      url.includes('wikidata.org')
        ? {
            entities: {
              Q1: { sitelinks: { enwiki: { title: 'Borodino' } }, descriptions: { en: { value: 'a battle' } } },
              Q2: { descriptions: { en: { value: 'siege of 1812' } } },
              Q3: {},
            },
          }
        : { query: { pages: { 1: { title: 'Borodino', extract: 'The Battle of Borodino was fought.' } } } },
    )
  })
  const found = await loadSummaries(['Q1', 'Q2', 'Q3'])
  assert.deepEqual([...found], [['Q1', 'The Battle of Borodino was fought.'], ['Q2', 'siege of 1812']])
  assert.deepEqual(asked, ['www.wikidata.org', 'en.wikipedia.org'])
})
