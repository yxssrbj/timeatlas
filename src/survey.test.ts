import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { geoPath } from 'd3-geo'
import { realmsOf } from './borders.ts'
import { lookOf } from './look.ts'
import { drawSurvey, fitOf, worldIn } from './survey.ts'

const features = realmsOf(JSON.parse(readFileSync('public/borders/1700.json', 'utf8')))
const drawn = drawSurvey(features, [])

// The map as WorldMap used to draw it: projected straight to a 1440x900 screen.
const [width, height] = [1440, 900]
const sized = worldIn(width, height)
const fit = fitOf(width, height)
const toScreen = ([x, y]: number[]) => [fit.x + fit.k * x, fit.y + fit.k * y]

test('drawn shapes, fitted to the screen, land where the sized projection put them', () => {
  const path = geoPath(sized)
  let checked = 0
  features.features.forEach((f, i) => {
    const points = drawn.shapes.filter((s) => s.i === i).flatMap((s) => s.rings.flat())
    if (!points.length || !path(f)) return
    const xs = points.map((p) => toScreen(p)[0])
    const ys = points.map((p) => toScreen(p)[1])
    const got = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
    const [[x0, y0], [x1, y1]] = path.bounds(f)
    ;[x0, y0, x1, y1].forEach((v, j) => assert.ok(Math.abs(v - got[j]) < 0.75, `realm ${i}: ${got} vs ${[x0, y0, x1, y1]}`))
    checked++
  })
  assert.ok(checked > 500, `only ${checked} realms compared`)
})

test('label room scales with the fit', () => {
  const path = geoPath(sized)
  for (const spot of drawn.spots.slice(0, 50)) {
    const f = features.features[spot.i]
    assert.ok(Math.abs(spot.room * fit.k * fit.k - path.area(f)) / path.area(f) < 0.01, `room ${spot.i}`)
  }
})

test('the hues and border lines are the ones lookOf picks', () => {
  const look = lookOf(features)
  assert.deepEqual(drawn.hue, look.hue)
  for (const kind of ['coast', 'crisp', 'faint'] as const) assert.ok(drawn.lines[kind].length > 10, kind)
})

test('the shapes cover the same ground as the realms, holes cut out', () => {
  const path = geoPath(sized)
  const ringArea = (r: number[][]) =>
    Math.abs(r.reduce((a, p, j) => { const q = r[(j + 1) % r.length]; return a + p[0] * q[1] - q[0] * p[1] }, 0) / 2)
  const total = drawn.shapes.reduce((a, { rings }) => a + ringArea(rings[0]) - rings.slice(1).reduce((h, r) => h + ringArea(r), 0), 0)
  const want = features.features.reduce((a, f) => a + path.area(f), 0)
  assert.ok(Math.abs(total * fit.k * fit.k - want) / want < 0.002, `${total * fit.k * fit.k} vs ${want}`)
})

test('realmAt finds the realm under a point in unit space, respecting holes', async () => {
  const { realmAt } = await import('./survey.ts')
  const square = (x0: number, y0: number, x1: number, y1: number) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]
  const shapes = [
    { i: 3, rings: [square(0, 0, 100, 100), square(40, 40, 60, 60)] },
    { i: 7, rings: [square(200, 0, 300, 100)] },
  ]
  assert.equal(realmAt(shapes, [10, 10]), 3)
  assert.equal(realmAt(shapes, [50, 50]), -1) // in the hole
  assert.equal(realmAt(shapes, [250, 50]), 7)
  assert.equal(realmAt(shapes, [150, 50]), -1)
})

test('roomFor finds where a name of a given shape fits largest inside a country', async () => {
  const { roomFor } = await import('./survey.ts')
  const box = (x0: number, y0: number, x1: number, y1: number) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]
  const near = (got: number, want: number, slack: number) => assert.ok(Math.abs(got - want) <= slack, `${got} vs ${want}`)
  // A 5:1 name fills a 5:1 country.
  const flat = roomFor([{ i: 0, rings: [box(0, 0, 100, 20)] }], 5)!
  near(flat.size, 20, 1); near(flat.x, 50, 3); near(flat.y, 10, 1)
  // The same name in a tall country is limited by its width.
  near(roomFor([{ i: 0, rings: [box(0, 0, 20, 100)] }], 5)!.size, 4, 0.3)
  // A U-shape's centre of mass is in the gap: the name goes in its wide base instead.
  const u = [[0, 0], [10, 0], [10, 70], [90, 70], [90, 0], [100, 0], [100, 100], [0, 100], [0, 0]]
  const base = roomFor([{ i: 0, rings: [u] }], 4)!
  near(base.size, 25, 1); near(base.y, 87, 5)
  // A lake in the middle is not land, and the bigger of two islands wins.
  const lake = roomFor([{ i: 0, rings: [box(0, 0, 100, 100), box(20, 40, 80, 60)] }], 1)!
  near(lake.size, 40, 2)
  near(roomFor([{ i: 0, rings: [box(0, 0, 5, 5)] }, { i: 0, rings: [box(50, 50, 90, 60)] }], 4)!.x, 70, 2)
})

test('halves breaks a name into its two most even lines, or not at all', async () => {
  const { halves } = await import('./survey.ts')
  const letters = (s: string) => s.length
  assert.deepEqual(halves('Ottoman Empire', letters), ['Ottoman', 'Empire'])
  assert.deepEqual(halves('Viceroyalty of New Spain', letters), ['Viceroyalty', 'of New Spain'])
  assert.deepEqual(halves('Polish–Lithuanian Commonwealth', letters), ['Polish–Lithuanian', 'Commonwealth'])
  assert.equal(halves('Tibet', letters), undefined)
})

test('the world is drawn as big as the map allows, with every inhabited shore in view', () => {
  for (const [w, h] of [[1440, 702], [1100, 702], [1920, 880], [390, 580]]) {
    const at = worldIn(w, h)
    // Cape Horn, New Zealand's Stewart Island, and the far north.
    for (const place of [[-67.3, -56], [168, -47.2], [-40, 83.6]] as [number, number][]) {
      const [x, y] = at(place)!
      assert.ok(x > 0 && x < w && y > 0 && y < h, `${place} at ${x},${y} in ${w}x${h}`)
    }
  }
})
