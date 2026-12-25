import { feature } from 'topojson-client'
import { geoArea, geoContains } from 'd3-geo'
import type { Feature, FeatureCollection, Geometry } from 'geojson'

/** Properties kept from Historical Basemaps (see scripts/fetch-borders.sh). */
export type Realm = {
  /** What the place was called that year, e.g. "Ottoman Empire". */
  NAME: string
  /** Who it answered to — same as NAME when sovereign. */
  SUBJECTO: string
  /** Wikipedia title, empty when the source has none. */
  wikipedia: string
}
export type RealmFeatures = FeatureCollection<Geometry, Realm>

/** One realm, the snapshot years it appears in, and by year its [home km², km² with the
 *  realms that answer to it, how many answer to it] (see scripts/build-names.mjs). From 1918
 *  on only the home land is stored: who answered to whom changes between surveys, so it is
 *  added up for the chosen year (see status.ts), from the map's own ruler in `under`. */
export type RealmName = {
  name: string
  years: number[]
  reach?: Record<number, [home: number, whole?: number, subjects?: number]>
  under?: Record<number, string>
}

let names: Promise<RealmName[]> | undefined
export const realmNames = (): Promise<RealmName[]> =>
  (names ??= fetch('borders/names.json').then((r) => r.json()))

/** A ring wound the wrong way reads as "everything except this", which paints the whole
 *  globe — India in the 1900 snapshot does exactly that. Each piece is judged on its own,
 *  since flipping a whole feature would only break the pieces that were already fine. */
export function fixWinding<F extends Feature<Geometry, any>>(f: F): F {
  const inside_out = (rings: number[][][]) =>
    geoArea({ type: 'Polygon', coordinates: rings }) > 2 * Math.PI

  const g = f.geometry
  // Some snapshots carry a feature with no geometry at all.
  if (!g) return f
  if (g.type === 'Polygon') {
    if (inside_out(g.coordinates)) g.coordinates.forEach((ring) => ring.reverse())
  } else if (g.type === 'MultiPolygon') {
    for (const poly of g.coordinates) if (inside_out(poly)) poly.forEach((ring) => ring.reverse())
  }
  return f
}

/** Several pieces of a snapshot can share a name; the largest is the one to show. */
export function biggestNamed(
  features: RealmFeatures,
  name: string,
): Feature<Geometry, Realm> | undefined {
  let best: Feature<Geometry, Realm> | undefined
  for (const f of features.features)
    if (f.properties.NAME === name && (!best || geoArea(f) > geoArea(best))) best = f
  return best
}

/** The realm drawn at a spot. Our coasts are coarse enough to leave some ports in the water, so
 *  one that no realm covers goes to the realm within about 25 km, if there is only one. */
export function realmAt(features: RealmFeatures, lon: number, lat: number): Feature<Geometry, Realm> | undefined {
  const over = (x: number, y: number) => features.features.filter((f) => f.geometry && geoContains(f, [x, y]))
  const here = over(lon, lat)
  if (here.length) return here[0]
  const beside = new Set(
    [0, 1, 2, 3, 4, 5, 6, 7].flatMap((i) => {
      const turn = (i * Math.PI) / 4
      const wide = Math.cos((lat * Math.PI) / 180)
      return over(lon + (0.22 * Math.cos(turn)) / wide, lat + 0.22 * Math.sin(turn))
    }),
  )
  return beside.size === 1 ? [...beside][0] : undefined
}

let years: Promise<number[]> | undefined
export const snapshotYears = (): Promise<number[]> =>
  (years ??= fetch('borders/index.json').then((r) => r.json()))

/** Borders exist only at snapshot years; in between we show the closest one. */
export const nearestSnapshot = (year: number, snapshots: number[]): number =>
  snapshots.reduce((best, y) => (Math.abs(y - year) < Math.abs(best - year) ? y : best))

/** Public data lives at the site root; a worker's own URL is elsewhere, so spell it out. */
const data = (file: string) => `${import.meta.env?.BASE_URL ?? '/'}${file}`

/** Land the source draws without a name. People lived there; our maps just don't say who ruled. */
export const UNRECORDED = 'No borders recorded'

/** A snapshot's topology as realms: wound the right way, with every name filled in. */
export function realmsOf(topo: any): RealmFeatures {
  const fc = feature(topo, topo.objects[Object.keys(topo.objects)[0]]) as unknown as RealmFeatures
  // The source leaves NAME/SUBJECTO null on some polygons; fill them once here so
  // every consumer can treat them as strings.
  for (const f of fc.features) {
    fixWinding(f)
    const p = f.properties
    p.NAME = p.NAME || p.SUBJECTO || UNRECORDED
    p.SUBJECTO = p.SUBJECTO || p.NAME
    p.wikipedia = p.wikipedia || ''
  }
  return fc
}

const cache = new Map<number, Promise<RealmFeatures>>()

export function loadSnapshot(year: number): Promise<RealmFeatures> {
  let pending = cache.get(year)
  if (!pending) {
    pending = fetch(data(`borders/${year}.json`))
      .then((r) => {
        if (!r.ok) throw new Error(`borders/${year}.json: ${r.status}`)
        return r.json()
      })
      .then(realmsOf)
    cache.set(year, pending)
  }
  return pending
}

/** Land each realm took since the survey before this one, and how much of it came from whom
 *  without being on the list of recorded transfers (scripts/build-gains.mjs). */
export type Gain = Feature<
  Geometry,
  { NAME: string; km2: number; unlisted?: [from: string, km2: number][] }
>

/** The gains are a flourish: if they fail to load, the map just doesn't glow. */
export const loadGains = (year: number): Promise<Gain[]> =>
  fetch(data(`borders/gains/${year}.json`))
    .then((r) => r.json())
    .then((topo) => (feature(topo, topo.objects[Object.keys(topo.objects)[0]]) as unknown as FeatureCollection<Geometry, Gain['properties']>).features)
    .catch(() => [])
