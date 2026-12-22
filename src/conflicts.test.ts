import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { ON_MAP } from './sides.ts'
import { battlesIn, realmsAtWar, warsIn, whenFought, type Battle, type War, calendarGap } from './conflicts.ts'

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

test('a battle is dated by its days, or by its year when nobody recorded one', () => {
  assert.equal(whenFought(battles[0]), '12 September 1683')
  assert.equal(whenFought({ ...battles[0], end: '1683-09-14' }), '12 September 1683 – 14 September 1683')
  assert.equal(whenFought({ ...battles[0], day: '' }), '1683')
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

test('a side is found by its own name, or by one checked by hand', () => {
  assert.deepEqual([...realmsAtWar(['Ottoman Empire'], ['Ottoman Empire', 'France'])], ['Ottoman Empire'])
  assert.deepEqual([...realmsAtWar(['First French Empire'], ['France'])], ['France'])
  assert.deepEqual([...realmsAtWar(['Qing dynasty'], ['Manchu Empire'])], ['Manchu Empire'])
  assert.deepEqual([...realmsAtWar(['Soviet Union'], ['White Russia', 'USSR'])], ['USSR'])
})

test('sharing a word with a country is not being that country', () => {
  const lit = (side: string, ...onMap: string[]) => [...realmsAtWar([side], onMap)]
  assert.deepEqual(lit('United States', 'United States Virgin Islands', 'United States of America'), ['United States of America'])
  assert.deepEqual(lit('African Union Mission to Somalia', 'Somalia'), [])
  assert.deepEqual(lit('China', 'French Indo-China'), [])
  assert.deepEqual(lit('South Vietnam', 'Vietnam'), [])
  assert.deepEqual(lit('Democratic Republic of the Congo', 'Congo', 'Zaire'), ['Zaire'])
  assert.deepEqual(lit('Atlantis', 'France'), [])
})

test('every name in the hand-checked list is one the map really uses', () => {
  const names: { name: string }[] = JSON.parse(readFileSync(new URL('../public/borders/names.json', import.meta.url), 'utf8'))
  const known = new Set(names.map((n) => n.name))
  assert.deepEqual([...ON_MAP.values()].flat().filter((realm) => !known.has(realm)), [])
})

test('two dates a calendar apart are told from two that disagree', () => {
  assert.equal(calendarGap('1642-11-02', '1642-10-23'), 10)
  assert.equal(calendarGap('1746-01-28', '1746-01-17'), 11)
  assert.equal(calendarGap('1945-02-08', '1945-02-19'), 0)
  assert.equal(calendarGap('1548-04-02', '1548-02-14'), 0)
})
