import { test } from 'node:test'
import assert from 'node:assert/strict'
import { rulersAt } from './wikidata.ts'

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
