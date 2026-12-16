import { test } from 'node:test'
import assert from 'node:assert/strict'
import { battlesIn, realmsAtWar, warsIn, type Battle, type War } from './conflicts.ts'

const battles: Battle[] = [
  { id: 'Q1', name: 'Vienna', year: 1683, day: '1683-09-12', of: ['Q10'], lon: 16, lat: 48 },
  { id: 'Q2', name: 'Elsewhere', year: 1684, day: '1684-01-01', of: [], lon: 0, lat: 0 },
]

const wars: War[] = [
  { id: 'Q10', name: 'Great Turkish War', from: 1683, to: 1699, sides: [], source: 'wikidata' },
  { id: 'Q11', name: 'A one-year war', from: 1700, sides: [], source: 'wikidata' },
  { id: 'Q12', name: 'Later', from: 1800, to: 1810, sides: [], source: 'wikidata' },
]

test('battles show in their own year only', () => {
  assert.deepEqual(battlesIn(battles, 1683).map((b) => b.name), ['Vienna'])
  assert.deepEqual(battlesIn(battles, 1685), [])
})

test('a war is underway through its last year', () => {
  assert.deepEqual(warsIn(wars, 1699).map((w) => w.name), ['Great Turkish War'])
  assert.deepEqual(warsIn(wars, 1700).map((w) => w.name), ['A one-year war'])
})

test('the war actually being fought beats a centuries-long umbrella', () => {
  const mixed: War[] = [
    { id: 'a', name: 'Mexican Indian Wars', from: 1519, to: 1933, sides: [], source: 'wikidata' },
    { id: 'b', name: 'Great Turkish War', from: 1683, to: 1699, sides: [], source: 'wikidata' },
  ]
  assert.deepEqual(
    warsIn(mixed, 1683).map((w) => w.name),
    ['Great Turkish War', 'Mexican Indian Wars'],
  )
})

test('a war with no end date lasts its starting year', () => {
  assert.deepEqual(warsIn(wars, 1701), [])
})

test('belligerents are matched to realms on the map, loosely', () => {
  const onMap = ['Ottoman Empire', 'Holy Roman Empire', 'Poland-Lithuania']
  assert.deepEqual(
    [...realmsAtWar(['Ottoman Empire', 'Poland'], onMap)],
    ['Ottoman Empire', 'Poland-Lithuania'],
  )
})

test('the same country styled differently still matches', () => {
  const onMap = ['French Empire', 'Russian Empire', 'Oman']
  assert.deepEqual([...realmsAtWar(['French First Empire'], onMap)], ['French Empire'])
  assert.deepEqual([...realmsAtWar(['Russia'], onMap)], ['Russian Empire'])
  assert.deepEqual([...realmsAtWar(['First French Empire'], ['France'])], ['France'])
  // Near-alike names that are nowhere near each other.
  assert.deepEqual([...realmsAtWar(['Austria'], ['Australia'])], [])
  assert.deepEqual([...realmsAtWar(['Niger'], ['Nigeria'])], [])
  // Not every near-miss is a match: these are three different places.
  assert.deepEqual([...realmsAtWar(['Ottoman Empire', 'Empire of Brazil'], onMap)], [])
})

test('a belligerent with no realm on the map is left out', () => {
  assert.deepEqual([...realmsAtWar(['Atlantis'], ['France'])], [])
  assert.deepEqual([...realmsAtWar(['Ottoman Empire'], ['Oman'])], [])
})
