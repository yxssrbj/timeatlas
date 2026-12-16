import test from 'node:test'
import assert from 'node:assert/strict'
import { buildScene } from './theatre.ts'
import type { Battle } from './conflicts.ts'

const onLand = () => false
const france = { name: 'France', at: [2, 47] as [number, number] }
const spain = { name: 'Spain', at: [-4, 40] as [number, number] }

const battle = (id: string, lon: number, lat: number, day = '1700-06-01'): Battle => ({
  id,
  name: id,
  year: 1700,
  day,
  of: [],
  lon,
  lat,
})

test('each side marches toward the other', () => {
  const { routes, columns } = buildScene(1700, [france, spain], [], onLand)
  assert.equal(columns.length, 6)
  assert.deepEqual(routes[0].points, [france.at, spain.at])
  assert.deepEqual(routes[1].points, [spain.at, france.at])
})

test('one side alone has nobody to march at', () => {
  assert.deepEqual(buildScene(1700, [france], [], onLand).columns, [])
})

test('the roads head for the fighting, not for the other capital', () => {
  const { routes } = buildScene(1812, [france, spain], [battle('near', 0, 44)], onLand)
  assert.deepEqual(routes[0].points, [france.at, [0, 44]])
  assert.deepEqual(routes[1].points, [spain.at, [0, 44]])
})

test('a campaign is walked in the order it was fought', () => {
  const marched = [
    { ...battle('third', 10, 50, '1812-09-07'), of: ['Q1'] },
    { ...battle('first', 2, 46, '1812-06-24'), of: ['Q1'] },
    { ...battle('second', 6, 48, '1812-08-17'), of: ['Q1'] },
    { ...battle('elsewhere', 3, 45, '1812-07-01'), of: ['Q9'] },
  ]
  const { routes, blasts } = buildScene(1812, [france, spain], marched, onLand, 'Q1')
  assert.deepEqual(
    blasts.map((b) => b.id),
    ['first', 'second', 'third'],
    'the other war is left out of this one',
  )
  assert.deepEqual(routes[0].points, [france.at, [2, 46], [6, 48], [10, 50]])
})

test('a bigger battle sends more columns', () => {
  const small = buildScene(1812, [france, spain], [battle('skirmish', 0, 44)], onLand)
  const huge = { ...battle('Borodino', 0, 44), men: 250_000 }
  const big = buildScene(1812, [france, spain], [huge], onLand)
  assert.equal(small.columns.length / 2, 3, 'three columns when nobody counted')
  assert.equal(big.columns.length / 2, 5)
  assert.equal(big.might, 250_000)
})

test('the dead stand in for the size of a battle nobody counted', () => {
  const { might } = buildScene(1812, [france, spain], [{ ...battle('b', 0, 44), dead: 20_000 }], onLand)
  assert.equal(might, 80_000)
})

test('one side with a battle of its own still marches', () => {
  const { columns } = buildScene(1812, [france], [battle('near', 0, 44)], onLand)
  assert.equal(columns.length, 3)
})

test('a battle far from every belligerent belongs to another war', () => {
  const { blasts } = buildScene(
    1700,
    [france, spain],
    [battle('near', 0, 44), battle('far', 120, 30)],
    onLand,
  )
  assert.deepEqual(
    blasts.map((b) => b.id),
    ['near'],
  )
})

test('a crossing over water is sailed, not walked', () => {
  const { columns } = buildScene(1700, [france, spain], [], () => true)
  assert.ok(columns.every((c) => c.kind === 'ship'))
})

test('the year decides the era, and only modern wars shoot', () => {
  assert.equal(buildScene(1600, [france, spain], [], onLand).era, 'early')
  assert.ok(!buildScene(1600, [france, spain], [], onLand).columns.some((c) => c.kind === 'shot'))
  assert.ok(buildScene(1944, [france, spain], [], onLand).columns.some((c) => c.kind === 'shot'))
})
