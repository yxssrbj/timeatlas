import { test } from 'node:test'
import assert from 'node:assert/strict'
import { BREAKTHROUGHS, reached, spread } from './breakthroughs.ts'
import { ERAS, eraOf } from './look.ts'

test('a breakthrough shows from its own year until its era ends', () => {
  const telescope = BREAKTHROUGHS.find((b) => b.name === 'The telescope')!
  assert.deepEqual([1607, 1608, 1699, 1700].map((year) => reached(telescope, year)), [false, true, true, false])
})

test('every entry can be placed, dated, drawn and traced to its source', () => {
  assert.equal(new Set(BREAKTHROUGHS.map((b) => b.name)).size, BREAKTHROUGHS.length)
  for (const b of BREAKTHROUGHS) {
    assert.ok(b.year >= 1500 && b.year <= 2026, b.name)
    assert.ok(Math.abs(b.at[0]) <= 180 && Math.abs(b.at[1]) <= 90, b.name)
    assert.ok(b.place && b.story.length > 60 && b.article && b.icon.startsWith('M'), b.name)
  }
  for (const era of ERAS) assert.ok(BREAKTHROUGHS.filter((b) => eraOf(b.year) === era).length >= 6, era.name)
})

test('icons that would overlap move apart, and the rest stay put', () => {
  const apart = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1])
  const [a, b, c, far] = spread([[100, 100], [103, 101], [100, 100], [400, 300]], 26)
  for (const [p, q] of [[a, b], [b, c], [a, c]]) assert.ok(apart(p, q) > 25.5, String(apart(p, q)))
  assert.deepEqual(far, [400, 300])
  assert.ok(apart(a, [100, 100]) < 40, 'no further than it has to')
})
