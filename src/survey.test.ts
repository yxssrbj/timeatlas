import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { geoNaturalEarth1, geoPath } from 'd3-geo'
import { realmsOf } from './borders.ts'
import { lookOf } from './look.ts'
import { drawSurvey, fitOf } from './survey.ts'

const features = realmsOf(JSON.parse(readFileSync('public/borders/1700.json', 'utf8')))
const drawn = drawSurvey(features, [])

// The map as WorldMap used to draw it: projected straight to a 1440x900 screen.
const [width, height] = [1440, 900]
const sized = geoNaturalEarth1().fitExtent([[8, 8], [width - 8, height - 8]], { type: 'Sphere' })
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

test('label spots scale with the fit', () => {
  const path = geoPath(sized)
  for (const spot of drawn.spots.slice(0, 50)) {
    const f = features.features[spot.i]
    const [x, y] = path.centroid(f)
    const [sx, sy] = toScreen([spot.x, spot.y])
    assert.ok(Math.abs(sx - x) < 0.5 && Math.abs(sy - y) < 0.5, `spot ${spot.i}`)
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
