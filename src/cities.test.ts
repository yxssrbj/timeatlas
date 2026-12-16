import test from 'node:test'
import assert from 'node:assert/strict'
import { citiesNear, type City } from './cities.ts'
import type { Point } from './theatre.ts'

const road: Point[] = [
  [2, 48],
  [20, 52],
]
const city = (name: string, lon: number, lat: number, from?: number): City => ({
  id: name,
  name,
  lon,
  lat,
  ...(from === undefined ? {} : { from }),
})

test('a capital far from the road is left off', () => {
  const found = citiesNear([city('Paris', 2, 48), city('Lima', -77, -12)], road, 1812)
  assert.deepEqual(found.map((c) => c.name), ['Paris'])
})

test('a city not yet founded is left off', () => {
  const found = citiesNear([city('Saint Petersburg', 3, 48, 1703)], road, 1600)
  assert.deepEqual(found, [])
  assert.equal(citiesNear([city('Saint Petersburg', 3, 48, 1703)], road, 1812).length, 1)
})

test('the nearest come first, and only a few of them', () => {
  const many = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => city(`town ${n}`, 2 + n * 0.5, 48))
  const found = citiesNear(many, road, 1812, 3)
  assert.deepEqual(found.map((c) => c.name), ['town 1', 'town 2', 'town 3'])
})
