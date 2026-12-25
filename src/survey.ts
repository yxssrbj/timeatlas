import { geoBounds, geoNaturalEarth1, geoPath, geoStream, type GeoPermissibleObjects } from 'd3-geo'
import type { Gain, RealmFeatures } from './borders'
import type { ProvinceFeatures } from './provinces.ts'
import { lookOf } from './look.ts'

/** Shapes are projected once per survey at this scale, whatever the screen, and fitted to it
 *  with one transform. Large enough that 3-digit paths stay exact at the deepest zoom. */
const UNIT = 1000
const unit = geoNaturalEarth1().scale(UNIT).translate([0, 0])

/** A survey ready to draw, in unit space: shapes and lines for the GPU, the land each realm
 *  took as SVG paths for the glow above it, label spots, and each realm's hue. */
export type Drawn = {
  gains: (string | undefined)[]
  /** How much room (unit area) realm i's shape has for a label. */
  spots: { i: number; room: number }[]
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

/** Provinces ready to draw, worked out once as they load: doing it when the slider crosses from
 *  one set to the other froze the map. In unit space, except the boxes, in degrees. */
export type DrawnProvinces = {
  /** One entry per polygon of province i, outer ring first, then its holes. */
  pieces: { i: number; rings: number[][][] }[]
  /** Every ring, closed, for the outlines. */
  edges: { i: number; ring: number[][] }[]
  /** Where each name would go, and the room (unit area) there. */
  spots: { i: number; name: string; x: number; y: number; room: number }[]
  boxes: [[number, number], [number, number]][]
}

export function drawProvinces({ features }: ProvinceFeatures): DrawnProvinces {
  const path = geoPath(unit)
  const pieces = features.flatMap((f, i) => polygonsOf(f).map((rings) => ({ i, rings })))
  return {
    pieces,
    edges: pieces.flatMap(({ i, rings }) => rings.map((r) => ({ i, ring: [...r, r[0]] }))),
    boxes: features.map((f) => geoBounds(f)),
    spots: features.flatMap((f, i) => {
      // Chronas names one shape with its "XXX" placeholder; it has no name to show.
      if (f.properties.name === 'XXX') return []
      const room = path.area(f)
      const [x, y] = path.centroid(f)
      return !room || Number.isNaN(x) ? [] : [{ i, name: f.properties.name, x, y, room }]
    }),
  }
}

export function drawSurvey(features: RealmFeatures, gains: Gain[]): Drawn {
  const path = geoPath(unit)
  const look = lookOf(features)
  return {
    gains: gains.map((g) => path(g) ?? undefined),
    spots: features.features.flatMap((f, i) => {
      const room = path.area(f)
      return room ? [{ i, room }] : []
    }),
    hue: look.hue,
    shapes: features.features.flatMap((f, i) => polygonsOf(f).map((rings) => ({ i, rings }))),
    lines: { coast: ringsOf(look.coast), crisp: ringsOf(look.crisp), faint: ringsOf(look.faint) },
  }
}

/** The projection that fits the world to a width x height map. The bottom tenth, Antarctica's
 *  empty ice, may run past the edge: the inhabited world is drawn bigger for it. */
export const worldIn = (width: number, height: number) =>
  geoNaturalEarth1().fitExtent([[8, 8], [width - 8, height * 1.12]], { type: 'Sphere' })

/** The scale and offset that put unit space onto a width x height map. */
export function fitOf(width: number, height: number) {
  const sized = worldIn(width, height)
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
/** A shape's bounds as [left, top, right, bottom], worked out once. */
export function boxOf(shape: Shape): number[] {
  let box = boxes.get(shape)
  if (!box) {
    box = [Infinity, Infinity, -Infinity, -Infinity]
    for (const [x, y] of shape.rings[0])
      box = [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x), Math.max(box[3], y)]
    boxes.set(shape, box)
  }
  return box
}
/** The realm whose shape holds `point` (unit space), or -1. Flat even-odd test on the shapes
 *  the GPU draws: far cheaper than geoContains on the sphere, and the same answer on screen. */
export function realmAt(shapes: Shape[], [x, y]: number[]): number {
  for (const shape of shapes) {
    const box = boxOf(shape)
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

/** The middle of the largest box, `aspect` times as wide as it is tall, that fits inside one
 *  of `pieces`, and that box's height. Squeezing x by `aspect` makes the box a square, so this
 *  is a quadtree search for the point furthest from any border, counted in whole squares. */
export function roomFor(pieces: Shape[], aspect: number): { x: number; y: number; size: number } | undefined {
  let best = { x: 0, y: 0, half: 0 }
  const squeezed = pieces.map((shape) => {
    const [x0, y0, x1, y1] = boxOf(shape)
    const w = (x1 - x0) / aspect
    return { shape, x0: x0 / aspect, y0, w, h: y1 - y0, most: Math.min(w, y1 - y0) / 2 }
  })
  // Roomiest first, so the many small islands are ruled out by their size alone.
  for (const { shape, x0, y0, w, h, most } of squeezed.sort((a, b) => b.most - a.most)) {
    if (most <= best.half) break
    const flat = shape.rings.map((r) => r.map(([x, y]) => [x / aspect, y]))
    const step = Math.max(most, Math.max(w, h) / 32)
    const cells: number[][] = []
    for (let x = x0 + step / 2; x < x0 + w + step / 2; x += step)
      for (let y = y0 + step / 2; y < y0 + h + step / 2; y += step) cells.push([x, y, step / 2, Infinity])
    for (const [x, y, half, bound] of cells) {
      // Within 3% is closer than the eye can tell.
      if (bound <= best.half * 1.03) continue
      const room = clearance(flat, x, y, best.half * 1.03 - half)
      if (room > best.half) best = { x: x * aspect, y, half: room }
      if (room + half <= best.half * 1.03) continue
      const q = half / 2
      for (const [dx, dy] of [[-q, -q], [q, -q], [-q, q], [q, q]]) cells.push([x + dx, y + dy, q, room + half])
    }
  }
  return best.half ? { x: best.x, y: best.y, size: best.half * 2 } : undefined
}

/** Half the side of the largest square centred on a point that touches no ring; negative outside.
 *  Stops early once it is down to `enough`, where the caller has no more use for the point. */
function clearance(rings: number[][][], px: number, py: number, enough: number) {
  let least = Infinity
  let within = false
  for (const ring of rings)
    for (let a = 0, b = ring.length - 1; a < ring.length; b = a++) {
      const x = ring[a][0] - px, y = ring[a][1] - py
      const dx = ring[b][0] - px - x, dy = ring[b][1] - py - y
      if (y > 0 !== y + dy > 0 && x - (y * dx) / dy > 0) within = !within
      // Edges wholly beyond the nearest one so far can't be nearer.
      if (Math.min(x, x + dx) >= least || Math.max(x, x + dx) <= -least || Math.min(y, y + dy) >= least || Math.max(y, y + dy) <= -least) continue
      // The nearest point of an edge is an end, or where it crosses a diagonal of the square.
      for (const t of [0, (y - x) / (dx - dy), (-x - y) / (dx + dy)])
        if (t >= 0 && t <= 1) least = Math.min(least, Math.max(Math.abs(x + t * dx), Math.abs(y + t * dy)))
      if (least <= enough) return least
    }
  return within ? least : -least
}

/** A name split at the space that leaves its two lines most even, or undefined for one word. */
export function halves(name: string, width: (line: string) => number): [string, string] | undefined {
  const words = name.split(' ')
  let best: [string, string] | undefined
  let least = Infinity
  for (let n = 1; n < words.length; n++) {
    const lines: [string, string] = [words.slice(0, n).join(' '), words.slice(n).join(' ')]
    const w = Math.max(...lines.map(width))
    if (w < least) [best, least] = [lines, w]
  }
  return best
}
