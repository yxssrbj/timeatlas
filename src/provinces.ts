import { feature } from 'topojson-client'
import type { FeatureCollection, Geometry } from 'geojson'
import { fixWinding } from './borders.ts'

/** Properties kept from Chronas (see scripts/fetch-provinces.sh). */
export type Province = { name: string }
export type ProvinceFeatures = FeatureCollection<Geometry, Province>

/** Who held each province, by snapshot year. A year's array runs in the same order as the
 *  shapes in provinces.json, and 0 means nobody held it — see scripts/build-rulers.mjs. */
export type Holdings = {
  provinces: number
  /** [name, colour] per ruler, addressed from 1 so that 0 can mean nobody. */
  rulers: [string, string][]
  held: Record<string, number[]>
}

let shapes: Promise<ProvinceFeatures> | undefined
export const loadProvinces = (): Promise<ProvinceFeatures> =>
  (shapes ??= fetch('provinces.json')
    .then((r) => {
      if (!r.ok) throw new Error(`provinces.json: ${r.status}`)
      return r.json()
    })
    .then((topo) => {
      const fc = feature(
        topo,
        topo.objects[Object.keys(topo.objects)[0]],
      ) as unknown as ProvinceFeatures
      for (const f of fc.features) fixWinding(f)
      return fc
    }))

let holdings: Promise<Holdings> | undefined
export const loadHoldings = (): Promise<Holdings> =>
  (holdings ??= fetch('rulers.json').then((r) => {
    if (!r.ok) throw new Error(`rulers.json: ${r.status}`)
    return r.json()
  }))

/** The ruler of the province drawn at this position, or nothing where the year has no
 *  ownership at all (Chronas stops in the 1990s) or nobody held that ground. */
export function rulerAt(
  holdings: Holdings | undefined,
  year: number,
  at: number,
): [string, string] | undefined {
  const row = holdings?.held[year]
  const slot = row?.[at]
  return slot ? holdings!.rulers[slot - 1] : undefined
}

/** A quick box test before the real one: geoContains walks every ring of a polygon, which
 *  is far too much work for two and a half thousand provinces on every mouse move, while a
 *  bounding box rules out all but a handful. A box that crosses the date line has its east
 *  edge west of its west edge, and wraps the long way round. */
export function inBounds(
  bounds: [[number, number], [number, number]],
  [lon, lat]: [number, number],
): boolean {
  const [[west, south], [east, north]] = bounds
  if (lat < south || lat > north) return false
  return west <= east ? lon >= west && lon <= east : lon >= west || lon <= east
}
