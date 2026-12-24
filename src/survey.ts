import { geoNaturalEarth1, geoPath } from 'd3-geo'
import type { Gain, RealmFeatures } from './borders'
import { lookOf } from './look.ts'

/** Shapes are projected once per survey at this scale, whatever the screen, and fitted to it
 *  with one transform. Large enough that 3-digit paths stay exact at the deepest zoom. */
const UNIT = 1000
const unit = geoNaturalEarth1().scale(UNIT).translate([0, 0])

/** A survey ready to draw: SVG paths in unit space, label spots, and each realm's hue. */
export type Drawn = {
  realms: (string | undefined)[]
  gains: (string | undefined)[]
  coast: string
  crisp: string
  faint: string
  /** Where realm i's label could go, and how much room (unit area) its shape has. */
  spots: { i: number; x: number; y: number; room: number }[]
  hue: number[]
}

export function drawSurvey(features: RealmFeatures, gains: Gain[]): Drawn {
  const path = geoPath(unit)
  const look = lookOf(features)
  return {
    realms: features.features.map((f) => path(f) ?? undefined),
    gains: gains.map((g) => path(g) ?? undefined),
    coast: path(look.coast) ?? '',
    crisp: path(look.crisp) ?? '',
    faint: path(look.faint) ?? '',
    spots: features.features.flatMap((f, i) => {
      const room = path.area(f)
      const [x, y] = path.centroid(f)
      return !room || Number.isNaN(x) ? [] : [{ i, x, y, room }]
    }),
    hue: look.hue,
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
