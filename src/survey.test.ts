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

/** The [x0, y0, x1, y1] box of every coordinate pair in an SVG path string. */
function bounds(d: string) {
  const n = d.match(/-?\d+(\.\d+)?(e-?\d+)?/g)!.map(Number)
  const xs = n.filter((_, i) => i % 2 === 0)
  const ys = n.filter((_, i) => i % 2 === 1)
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
}

test('drawn shapes, fitted to the screen, land where the sized projection put them', () => {
  const path = geoPath(sized)
  let checked = 0
  features.features.forEach((f, i) => {
    const want = path(f)
    if (!want || !drawn.realms[i]) return
    const [x0, y0, x1, y1] = bounds(drawn.realms[i]!)
    const got = [...toScreen([x0, y0]), ...toScreen([x1, y1])]
    const expected = bounds(want)
    got.forEach((v, j) => assert.ok(Math.abs(v - expected[j]) < 0.75, `realm ${i}: ${got} vs ${expected}`))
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
  for (const kind of ['coast', 'crisp', 'faint'] as const) assert.ok(drawn[kind].length > 1000, kind)
})
