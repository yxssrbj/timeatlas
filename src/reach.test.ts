import { test } from 'node:test'
import assert from 'node:assert/strict'
import { km2, reachOf } from './reach.ts'
import type { RealmName } from './borders'

const surveys = [1900, 1914]
const names: RealmName[] = [
  { name: 'France', years: surveys, reach: { 1900: [532_000, 1_282_000, 1], 1914: [545_000, 11_220_000, 6] } },
  { name: 'Russian Empire', years: surveys, reach: { 1900: [21_760_000, 21_760_000, 0], 1914: [21_690_000, 22_100_000, 2] } },
  { name: 'Ottoman Empire', years: surveys, reach: { 1900: [3_170_000, 3_170_000, 0], 1914: [1_820_000, 1_820_000, 0] } },
  { name: 'Albania', years: [1914], reach: { 1914: [28_000, 28_000, 0] } },
  { name: '  ', years: [1914], reach: {} },
]

test('home land is ranked among all realms, an empire among those that rule others', () => {
  const france = reachOf(names, 'France', 1914, surveys)!
  assert.equal(france.homeRank, 3)
  assert.equal(france.realms, 4)
  assert.deepEqual(france.empire, { whole: 11_220_000, subjects: 6, rank: 2, rulers: 2 })
  assert.equal(reachOf(names, 'Ottoman Empire', 1914, surveys)!.empire, undefined)
})

test('change counts losses, and ignores a border that was only redrawn', () => {
  assert.deepEqual(reachOf(names, 'Ottoman Empire', 1914, surveys)!.since, { year: 1900, change: -1_350_000 })
  assert.deepEqual(reachOf(names, 'France', 1914, surveys)!.since, { year: 1900, change: 0 })
})

test('a big realm taking a small share of itself still counts as a gain', () => {
  const russia: RealmName[] = [
    { name: 'Russian Empire', years: [1783, 1800], reach: { 1783: [16_280_340, 16_280_340, 0], 1800: [16_589_909, 16_589_909, 0] } },
  ]
  assert.equal(reachOf(russia, 'Russian Empire', 1800, [1783, 1800])!.since!.change, 309_569)
})

test('a new name has no change, and the first survey has nothing before it', () => {
  assert.deepEqual(reachOf(names, 'Albania', 1914, surveys)!.since, { year: 1900, change: undefined })
  assert.equal(reachOf(names, 'France', 1900, surveys)!.since, undefined)
})

test('realms the table cannot measure have no reach', () => {
  assert.equal(reachOf(names, 'Unclaimed', 1914, surveys), undefined)
  assert.equal(reachOf(names, '  ', 1914, surveys), undefined)
})

test('areas read as round figures', () => {
  assert.equal(km2(11_220_241), '11.2 million km²')
  assert.equal(km2(531_386), '530,000 km²')
  assert.equal(km2(364), '360 km²')
  assert.equal(km2(999_999), '1,000,000 km²')
})
