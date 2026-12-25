import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import type { RealmFeatures } from './borders.ts'
import { ERAS, eraOf, lookOf } from './look.ts'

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
  const look = lookOf(realms(box('A', 0, 0, 1, 1), box('No borders recorded', 5, 5, 6, 6)))
  assert.equal(length(look.crisp) + length(look.faint), 0)
  assert.equal(look.hue[1], -1)
  assert.ok(look.hue[0] >= 0)
})

test('pieces of one realm never border each other', () => {
  const look = lookOf(realms(box('A', 0, 0, 1, 1), box('A', 1.02, 0, 2, 1)))
  assert.equal(length(look.crisp) + length(look.faint), 0)
  assert.equal(look.hue[0], look.hue[1])
})

test('each era starts in its own year and lasts until the next', () => {
  const ids = [1500, 1699, 1700, 1800, 1879, 1880, 1944, 1945, 2026].map((year) => eraOf(year).id)
  assert.deepEqual(ids, ['sail', 'sail', 'light', 'steam', 'steam', 'electric', 'electric', 'space', 'space'])
})

test('every era sets the same colours, and its text can be read', () => {
  const css = readFileSync(new URL('./theme.css', import.meta.url), 'utf8')
  const looks = ERAS.map(({ id }) => {
    const block = css.match(new RegExp(`\\[data-era='${id}'\\]\\s*\\{([^}]*)\\}`))?.[1] ?? ''
    return new Map([...block.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2]]))
  })
  const light = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  for (const [i, look] of looks.entries()) {
    assert.ok(look.size > 0, `${ERAS[i].id} has colours`)
    assert.deepEqual([...look.keys()], [...looks[0].keys()], `${ERAS[i].id} sets what the others set`)
    for (const text of ['--ink', '--ink-soft', '--gold']) {
      const ratio = (light(look.get(text)!) + 0.05) / (light(look.get('--paper')!) + 0.05)
      assert.ok(ratio >= 4.5, `${ERAS[i].id} ${text} on paper is ${ratio.toFixed(1)}`)
    }
  }
})
