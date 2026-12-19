import test from 'node:test'
import assert from 'node:assert/strict'
import { buildScene, campaign, enterNear, retreats } from './theatre.ts'
import type { Battle } from './conflicts.ts'

const france = { name: 'France', at: [2, 47] as [number, number] }
const russia = { name: 'Russia', at: [40, 56] as [number, number] }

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

test('a battle with no day stays off the arrow, since it cannot be put in order', () => {
  const stops = campaign([battle('dated', 25, 54, '1812-06-28'), battle('undated', 32, 54, '1812')], 'Q1')
  assert.deepEqual(stops.map((b) => b.id), ['dated'])
})

test('a long war calls at its twelve biggest battles, still in date order', () => {
  const many = Array.from({ length: 20 }, (_, i) =>
    battle(`b${i}`, i, 50, `1812-01-${String(i + 1).padStart(2, '0')}`, { men: i === 3 ? 250_000 : 1000 + i }),
  )
  const stops = campaign(many, 'Q1')
  assert.equal(stops.length, 12)
  assert.ok(stops.some((b) => b.id === 'b3'), 'the biggest is never dropped')
  assert.deepEqual(stops, [...stops].sort((a, b) => a.day.localeCompare(b.day)))
})

test('the dead stand in for the size of a battle nobody counted', () => {
  assert.equal(campaign([battle('b', 0, 44, '1812-06-01', { dead: 20_000 })], 'Q1')[0].men, 80_000)
})

test('the side whose land the first battle is on defends; the arrow is the other', () => {
  const holds = (side: string, [lon]: [number, number]) => side === 'Russia' && lon > 20
  const { attacker } = buildScene([russia, france], [battle('Vilnius', 25, 54, '1812-06-28')], 'Q1', holds)
  assert.equal(attacker?.name, 'France')
  assert.equal(attacker?.side, 1, 'keeps its place among the sides, for its colour')
})

test('with no dated battle there is nothing to walk', () => {
  const scene = buildScene([russia, france], [battle('b', 25, 54, '1812')], 'Q1', () => false)
  assert.equal(scene.attacker, undefined)
  assert.equal(scene.stops.length, 0)
})

test('an army from half a world away comes onto the map near the fighting', () => {
  const start = enterNear([0, 51], [69, 34])
  assert.ok(start[0] > 30, "Britain's arrow should enter from the east, not from London")
  assert.deepEqual(enterNear([2, 48], [4, 49]), [2, 48], 'a neighbour marches from home')
})

test('a leg that heads back toward the start is a retreat', () => {
  // Paris to Vilnius to Moscow, then back to Smolensk.
  assert.deepEqual(retreats([[2, 48], [25, 54], [37, 55], [32, 54.8]]), [false, false, true])
})
