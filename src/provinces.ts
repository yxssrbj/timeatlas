import { feature } from 'topojson-client'
import type { FeatureCollection, Geometry } from 'geojson'
import { fixWinding } from './borders.ts'
import { drawProvinces, type DrawnProvinces } from './survey.ts'

/** Properties kept from Chronas and Natural Earth (scripts/fetch-provinces.sh, fetch-regions.sh). */
export type Province = { name: string }
export type ProvinceFeatures = FeatureCollection<Geometry, Province>

/** Who held each province, by snapshot year. A year's array runs in the same order as the
 *  shapes in its province file, and 0 means nobody held it — see scripts/build-rulers.mjs. */
export type Holdings = {
  provinces: number
  /** [name, colour] per ruler, addressed from 1 so that 0 can mean nobody. */
  rulers: [string, string][]
  held: Record<string, number[]>
}

/** The first map with today's provinces (scripts/build-regions.mjs); before it, Chronas' historical
 *  ones, whose single set of regions misplaces modern names. */
export const MODERN = 1994
export type Atlas = { modern: boolean; provinces: ProvinceFeatures; holdings: Holdings; drawn: DrawnProvinces }

const get = async (file: string) => {
  const r = await fetch(file)
  if (!r.ok) throw new Error(`${file}: ${r.status}`)
  return r.json()
}
const load = async (modern: boolean, shapes: string, rulers: string): Promise<Atlas> => {
  const [topo, holdings] = await Promise.all([get(shapes), get(rulers)])
  const provinces = feature(topo, topo.objects[Object.keys(topo.objects)[0]]) as unknown as ProvinceFeatures
  for (const f of provinces.features) if (f.geometry) fixWinding(f)
  return { modern, provinces, holdings, drawn: drawProvinces(provinces) }
}

const loading = new Map<boolean, Promise<Atlas>>()
/** The provinces drawn on the maps from 1994 on, or on those before. Fetched once each. */
export function loadAtlas(modern: boolean): Promise<Atlas> {
  const known = loading.get(modern)
  if (known) return known
  const atlas = modern ? load(true, 'regions.json', 'region-rulers.json') : load(false, 'provinces.json', 'rulers.json')
  loading.set(modern, atlas)
  // A failed download may be tried again.
  atlas.catch(() => loading.delete(modern))
  return atlas
}

/** The atlas's own map year nearest to a snapshot: the set not on screen waits in the colours
 *  it will have when the slider crosses into it. */
export const ownYear = ({ modern, holdings }: Atlas, snapshot: number): number =>
  Object.keys(holdings.held)
    .map(Number)
    .filter((y) => y >= MODERN === modern)
    .reduce((a, b) => (Math.abs(b - snapshot) < Math.abs(a - snapshot) ? b : a))

/** The ruler of the province drawn at this position, or nothing where the year has no
 *  ownership at all or nobody held that ground. */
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

const luminance = ([r, g, b]: number[]) => {
  const c = [r, g, b].map((v) => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
}
/** Which label tone reads best on the ground under a name, sampled at one or more spots: a
 *  province drawn in `colour` over `ground`, the land beneath it (about rgb(105,104,92) on screen
 *  when unknown). The fill is 55% opaque, so the blend is what the name sits on; nobody's
 *  province shows the ground. `shade` is how much the paper's rim darkens that spot, 0 to 1. */
export function toneAcross(spots: { colour?: string; ground?: number[]; shade?: number }[]): 'on-light' | 'on-dark' {
  const under = spots.reduce((sum, { colour, ground = [105, 104, 92], shade = 0 }) => {
    const rgb = colour?.match(/\d+/g)?.map(Number)
    return sum + luminance((rgb ? rgb.map((v, i) => 0.55 * v + 0.45 * ground[i]) : ground).map((v) => v * (1 - shade)))
  }, 0) / spots.length
  // Dark text #1b140b against light text #f2e6cc: whichever has more contrast wins.
  const dark = (under + 0.05) / (luminance([27, 20, 11]) + 0.05)
  const light = (luminance([242, 230, 204]) + 0.05) / (under + 0.05)
  return dark > light ? 'on-light' : 'on-dark'
}
