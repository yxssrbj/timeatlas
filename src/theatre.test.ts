import test from 'node:test'
import assert from 'node:assert/strict'
import { campaign, openingView, pathOf, type Point } from './theatre.ts'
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

// A 375×812 phone: the world fits its width as a 360×187 strip.
const sphere: [Point, Point] = [[8, 312], [367, 499]]
const oldWorld: [Point, Point] = [[160, 312], [330, 499]]

test('a portrait screen opens zoomed on the Old World instead of a thin strip', () => {
  const view = openingView(sphere, oldWorld, 375, 812)
  assert.ok(view, 'a phone gets an opening view')
  assert.ok(view.k > 2, `zoomed in, k=${view.k}`)
  assert.ok(Math.abs((oldWorld[0][0] + oldWorld[1][0]) / 2 * view.k + view.x - 375 / 2) < 1, 'Old World centred')
  assert.ok((oldWorld[1][0] - oldWorld[0][0]) * view.k <= 375, 'Old World fits across')
})

test('the opening view is centred on its region from north to south as well', () => {
  const view = openingView(sphere, [[150, 330], [280, 420]], 390, 466)!
  assert.ok(Math.abs(375 * view.k + view.y - 233) < 1)
})

test('the edge of the world never shows on a side of the opening view', () => {
  const view = openingView(sphere, [[300, 312], [367, 499]], 375, 812)!
  assert.ok(sphere[1][0] * view.k + view.x >= 375, 'east edge stays off screen')
  assert.ok(sphere[0][0] * view.k + view.x <= 0, 'west edge stays off screen')
})

test('a landscape screen keeps the whole world', () => {
  assert.equal(openingView([[8, 8], [1203, 630]], [[500, 8], [1100, 630]], 1211, 908), null)
})
