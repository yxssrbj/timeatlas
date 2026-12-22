import test from 'node:test'
import assert from 'node:assert/strict'
import { campaign, pathOf } from './theatre.ts'
import type { Battle } from './conflicts.ts'

const battle = (id: string, lon: number, lat: number, day: string, extra: Partial<Battle> = {}): Battle => ({
  id,
  name: id,
  year: Number(day.slice(0, 4)),
  day,
  of: ['Q1'],
  lon,
  lat,
  ...extra,
})

test('a campaign is walked in the order it was fought, and only its own battles', () => {
  const stops = campaign(
    [
      battle('third', 36, 55, '1812-09-07'),
      battle('first', 25, 54, '1812-06-28'),
      battle('second', 32, 54, '1812-08-19'),
      battle('elsewhere', 3, 45, '1812-07-01', { of: ['Q9'] }),
    ],
    'Q1',
  )
  assert.deepEqual(stops.map((b) => b.id), ['first', 'second', 'third'])
})

test('a battle with no day stays off the line, since it cannot be put in order', () => {
  const stops = campaign([battle('dated', 25, 54, '1812-06-28'), battle('undated', 32, 54, '1812')], 'Q1')
  assert.deepEqual(stops.map((b) => b.id), ['dated'])
})

test('a long war calls at its twelve best-known battles, still in date order', () => {
  const many = Array.from({ length: 20 }, (_, i) =>
    battle(`b${i}`, i, 50, `1812-01-${String(i + 1).padStart(2, '0')}`, { fame: i === 3 ? 90 : i }),
  )
  const stops = campaign(many, 'Q1')
  assert.equal(stops.length, 12)
  assert.ok(stops.some((b) => b.id === 'b3'), 'the best known is never dropped')
  assert.deepEqual(stops, [...stops].sort((a, b) => a.day.localeCompare(b.day)))
})

test('a line over the date line breaks at the edge of the map instead of crossing it', () => {
  assert.equal(pathOf([[90, 5], [98, 5], [2, 6], [10, 6]], 50), 'M90,5L98,5M2,6L10,6')
  assert.equal(pathOf([[10, 5], [20, 5]], 50), 'M10,5L20,5')
})
