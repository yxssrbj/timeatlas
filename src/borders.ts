import { feature } from 'topojson-client'
import type { FeatureCollection, Geometry } from 'geojson'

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

let years: Promise<number[]> | undefined
export const snapshotYears = (): Promise<number[]> =>
  (years ??= fetch('borders/index.json').then((r) => r.json()))

/** Borders exist only at snapshot years; in between we show the closest one. */
export const nearestSnapshot = (year: number, snapshots: number[]): number =>
  snapshots.reduce((best, y) => (Math.abs(y - year) < Math.abs(best - year) ? y : best))

const cache = new Map<number, Promise<RealmFeatures>>()

export function loadSnapshot(year: number): Promise<RealmFeatures> {
  let pending = cache.get(year)
  if (!pending) {
    pending = fetch(`borders/${year}.json`)
      .then((r) => {
        if (!r.ok) throw new Error(`borders/${year}.json: ${r.status}`)
        return r.json()
      })
      .then((topo) => {
        const fc = feature(
          topo,
          topo.objects[Object.keys(topo.objects)[0]],
        ) as unknown as RealmFeatures
        // The source leaves NAME/SUBJECTO null on some polygons; fill them once here so
        // every consumer can treat them as strings.
        for (const f of fc.features) {
          const p = f.properties
          p.NAME = p.NAME || p.SUBJECTO || 'Unclaimed'
          p.SUBJECTO = p.SUBJECTO || p.NAME
          p.wikipedia = p.wikipedia || ''
        }
        return fc
      })
    cache.set(year, pending)
  }
  return pending
}
