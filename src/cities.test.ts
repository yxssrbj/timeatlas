import test from 'node:test'
import assert from 'node:assert/strict'
import { citiesNear, type City } from './cities.ts'
import type { Point } from './theatre.ts'

const road: Point[] = [
  [2, 48],
  [20, 52],
]
const city = (name: string, lon: number, lat: number, from?: number, to?: number): City => ({
  id: name,
  name,
  lon,
  lat,
  pop: 100_000,
  ...(from === undefined ? {} : { from }),
  ...(to === undefined ? {} : { to }),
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

test('a city that has ended is left off once it has', () => {
  const edo = city('Edo', 3, 48, 1457, 1868)
  assert.deepEqual(citiesNear([edo], road, 1700).map((c) => c.name), ['Edo'])
  assert.deepEqual(citiesNear([edo], road, 1900), [])
})

test('a ruin with nobody in it and no end date is left off', () => {
  const ruin: City = { id: 'Seuthopolis', name: 'Seuthopolis', lon: 3, lat: 48 }
  assert.deepEqual(citiesNear([ruin], road, 1944), [])
})

test('the nearest come first, and only a few of them', () => {
  const many = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => city(`town ${n}`, 2 + n * 0.5, 48))
  const found = citiesNear(many, road, 1812, 3)
  assert.deepEqual(found.map((c) => c.name), ['town 1', 'town 2', 'town 3'])
})
