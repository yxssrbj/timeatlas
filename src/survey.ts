import { geoNaturalEarth1, geoPath, geoStream, type GeoPermissibleObjects } from 'd3-geo'
import type { Gain, RealmFeatures } from './borders'
import { lookOf } from './look.ts'

/** Shapes are projected once per survey at this scale, whatever the screen, and fitted to it
 *  with one transform. Large enough that 3-digit paths stay exact at the deepest zoom. */
const UNIT = 1000
const unit = geoNaturalEarth1().scale(UNIT).translate([0, 0])

/** A survey ready to draw, in unit space: shapes and lines for the GPU, the land each realm
 *  took as SVG paths for the glow above it, label spots, and each realm's hue. */
export type Drawn = {
  gains: (string | undefined)[]
  /** Where realm i's label could go, and how much room (unit area) its shape has. */
  spots: { i: number; x: number; y: number; room: number }[]
  hue: number[]
  /** One entry per polygon, outer ring first, then its holes. */
  shapes: { i: number; rings: number[][][] }[]
  lines: { coast: number[][][]; crisp: number[][][]; faint: number[][][] }
}

/** Every ring or line of an object, projected (and clipped) into unit space. */
export function ringsOf(object: GeoPermissibleObjects): number[][][] {
  const out: number[][][] = []
  let ring: number[][] = []
  geoStream(object, unit.stream({
    point: (x, y) => void ring.push([x, y]),
    lineStart: () => void (ring = []),
    lineEnd: () => void (ring.length > 1 && out.push(ring)),
    polygonStart: () => {},
    polygonEnd: () => {},
    sphere: () => {},
  }))
  return out
}

const area = (r: number[][]) => {
  let a = 0
  for (let j = 0, k = r.length - 1; j < r.length; k = j++) a += (r[k][0] - r[j][0]) * (r[k][1] + r[j][1])
  return a / 2
}
const inside = ([x, y]: number[], r: number[][]) => {
  let c = false
  for (let j = 0, k = r.length - 1; j < r.length; k = j++)
    if (r[j][1] > y !== r[k][1] > y && x < ((r[k][0] - r[j][0]) * (y - r[j][1])) / (r[k][1] - r[j][1]) + r[j][0]) c = !c
  return c
}

/** Clipping can split a polygon, so rings are sorted back into polygons: the biggest ring's
 *  winding marks outer rings, and each hole joins the smallest outer ring around it. */
export function polygonsOf(object: GeoPermissibleObjects): number[][][][] {
  const rings = ringsOf(object).filter((r) => r.length > 2)
  if (!rings.length) return []
  const areas = rings.map(area)
  const sign = Math.sign(areas.reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a)))
  const outers = rings.flatMap((r, j) => (Math.sign(areas[j]) === sign ? [{ r, a: Math.abs(areas[j]), holes: [] as number[][][] }] : []))
  rings.forEach((r, j) => {
    if (Math.sign(areas[j]) === sign) return
    const home = outers.filter((o) => inside(r[0], o.r)).sort((p, q) => p.a - q.a)[0]
    home?.holes.push(r)
  })
  return outers.map((o) => [o.r, ...o.holes])
}

export function drawSurvey(features: RealmFeatures, gains: Gain[]): Drawn {
  const path = geoPath(unit)
  const look = lookOf(features)
  return {
    gains: gains.map((g) => path(g) ?? undefined),
    spots: features.features.flatMap((f, i) => {
      const room = path.area(f)
      const [x, y] = path.centroid(f)
      return !room || Number.isNaN(x) ? [] : [{ i, x, y, room }]
    }),
    hue: look.hue,
    shapes: features.features.flatMap((f, i) => polygonsOf(f).map((rings) => ({ i, rings }))),
    lines: { coast: ringsOf(look.coast), crisp: ringsOf(look.crisp), faint: ringsOf(look.faint) },
  }
}

/** The scale and offset that put unit space onto a width x height map, matching the
 *  sized projection WorldMap uses for everything else. */
export function fitOf(width: number, height: number) {
  const sized = geoNaturalEarth1().fitExtent([[8, 8], [width - 8, height - 8]], { type: 'Sphere' })
  const [x, y] = sized.translate()
  return { k: sized.scale() / UNIT, x, y }
}

export type Survey = { year: number; features: RealmFeatures; gains: Gain[]; drawn: Drawn }

let worker: Worker | undefined
const pending = new Map<number, Promise<Survey>>()
const waiting = new Map<number, { resolve: (s: Survey) => void; reject: (e: Error) => void }>()

/** A survey's borders, prepared off the main thread so the slider never stalls on them.
 *  Each year is asked for once and kept. */
export function loadSurvey(year: number): Promise<Survey> {
  let survey = pending.get(year)
  if (survey) return survey
  if (!worker) {
    worker = new Worker(new URL('./survey.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }: MessageEvent<{ year: number; survey?: Survey; error?: string }>) => {
      const w = waiting.get(data.year)
      waiting.delete(data.year)
      if (!w) return
      if (data.survey) w.resolve(data.survey)
      else {
        pending.delete(data.year)
        w.reject(new Error(data.error))
      }
    }
  }
  survey = new Promise<Survey>((resolve, reject) => waiting.set(year, { resolve, reject }))
  pending.set(year, survey)
  worker.postMessage(year)
  return survey
}

type Shape = { i: number; rings: number[][][] }
const boxes = new WeakMap<Shape, number[]>()
/** The realm whose shape holds `point` (unit space), or -1. Flat even-odd test on the shapes
 *  the GPU draws: far cheaper than geoContains on the sphere, and the same answer on screen. */
export function realmAt(shapes: Shape[], [x, y]: number[]): number {
  for (const shape of shapes) {
    let box = boxes.get(shape)
    if (!box) {
      const xs = shape.rings[0].map((p) => p[0])
      const ys = shape.rings[0].map((p) => p[1])
      box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
      boxes.set(shape, box)
    }
    if (x < box[0] || x > box[2] || y < box[1] || y > box[3]) continue
    let inside = false
    for (const ring of shape.rings)
      for (let a = 0, b = ring.length - 1; a < ring.length; b = a++) {
        const [xa, ya] = ring[a], [xb, yb] = ring[b]
        if (ya > y !== yb > y && x < ((xb - xa) * (y - ya)) / (yb - ya) + xa) inside = !inside
      }
    if (inside) return shape.i
  }
  return -1
}
