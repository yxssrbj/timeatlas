import test from 'node:test'
import assert from 'node:assert/strict'
import { buildScene } from './theatre.ts'
import type { Battle } from './conflicts.ts'

const onLand = () => false
const france = { name: 'France', at: [2, 47] as [number, number] }
const spain = { name: 'Spain', at: [-4, 40] as [number, number] }

const battle = (id: string, lon: number, lat: number): Battle => ({
  id,
  name: id,
  year: 1700,
  lon,
  lat,
})

test('each side marches toward the other', () => {
  const { columns } = buildScene(1700, [france, spain], [], onLand)
  assert.equal(columns.length, 6)
  assert.deepEqual(columns[0].from, france.at)
  assert.deepEqual(columns[0].to, spain.at)
  assert.deepEqual(columns[3].to, france.at)
})

test('one side alone has nobody to march at', () => {
  assert.deepEqual(buildScene(1700, [france], [], onLand).columns, [])
})

test('the columns head for the fighting, not for the other capital', () => {
  const { columns } = buildScene(1812, [france, spain], [battle('near', 0, 44)], onLand)
  assert.deepEqual(columns[0].to, [0, 44])
  assert.deepEqual(columns[3].to, [0, 44])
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
