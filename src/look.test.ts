import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { RealmFeatures } from './borders.ts'
import { lookOf } from './look.ts'

/** A lon/lat box with a vertex every 0.05°, as the source's borders have. */
function box(name: string, west: number, south: number, east: number, north: number) {
  const ring: number[][] = []
  const edge = (a: number[], b: number[]) => {
    const n = Math.round(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])) / 0.05)
    for (let k = 0; k < n; k++) ring.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n])
  }
  edge([west, south], [west, north])
  edge([west, north], [east, north])
  edge([east, north], [east, south])
  edge([east, south], [west, south])
  ring.push([west, south])
  return { type: 'Feature', properties: { NAME: name, SUBJECTO: name, wikipedia: '' }, geometry: { type: 'Polygon', coordinates: [ring] } }
}
const realms = (...features: object[]) => ({ type: 'FeatureCollection', features }) as unknown as RealmFeatures
const length = (m: { coordinates: number[][][] }) => m.coordinates.reduce((n, line) => n + line.length, 0)

test('two realms a hairline apart share a border, not two coasts, and differ in colour', () => {
  // Same name hash would give both the same hue; the neighbour rule must split them.
  const look = lookOf(realms(box('A', 0, 0, 1, 1), box('B', 1.03, 0, 2, 1)))
  assert.ok(length(look.faint) > 0, 'facing edges are a border')
  assert.ok(length(look.coast) > 0, 'outer edges are coast')
  const borderLons = look.faint.coordinates.flat().map(([lon]) => lon)
  assert.ok(borderLons.every((lon) => lon > 0.6 && lon < 1.45), 'only edges within reach of the other realm are border')
  assert.notEqual(look.hue[0], look.hue[1])
})

test('a border touching a big realm is crisp', () => {
  const look = lookOf(realms(box('Empire', 0, 0, 8, 8), box('March', 8.02, 0, 9, 1)))
  assert.ok(length(look.crisp) > 0)
  assert.equal(length(look.faint), 0)
})

test('far-apart realms are all coast, and unclaimed land takes no hue', () => {
  const look = lookOf(realms(box('A', 0, 0, 1, 1), box('Unclaimed', 5, 5, 6, 6)))
  assert.equal(length(look.crisp) + length(look.faint), 0)
  assert.equal(look.hue[1], -1)
  assert.ok(look.hue[0] >= 0)
})

test('pieces of one realm never border each other', () => {
  const look = lookOf(realms(box('A', 0, 0, 1, 1), box('A', 1.02, 0, 2, 1)))
  assert.equal(length(look.crisp) + length(look.faint), 0)
  assert.equal(look.hue[0], look.hue[1])
})
