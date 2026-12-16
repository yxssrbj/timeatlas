/** The capitals, built at release time by scripts/build-cities.mjs. */

import type { Point } from './theatre.ts'

export type City = {
  id: string
  name: string
  lon: number
  lat: number
  /** Founded, and ceased to exist, where Wikidata says so. */
  from?: number
  to?: number
  /** People today, which is also our evidence the place is still there. */
  pop?: number
}

export async function loadCities(): Promise<City[]> {
  const res = await fetch('cities.json')
  if (!res.ok) throw new Error('no cities')
  return res.json()
}

/** Capitals the road passes near, as the atlases label them: only those that already
 *  stood in that year, the nearest first, and few enough to read. */
export function citiesNear(cities: City[], road: Point[], year: number, most = 6): City[] {
  if (!road.length) return []
  const near = (c: City) =>
    Math.min(...road.map(([lon, lat]) => Math.hypot(lon - c.lon, lat - c.lat)))

  return cities
    // Standing in that year: founded by then, not yet ended, and either inhabited today
    // or dated to its end. Without the last rule the 1944 map named Seuthopolis, a town
    // abandoned around 300 BC and now under a reservoir.
    .filter((c) => (c.from ?? -4000) <= year && (c.to ?? 9999) >= year && (c.pop || c.to))
    .map((c) => ({ city: c, away: near(c) }))
    .filter(({ away }) => away < 6)
    .sort((a, b) => a.away - b.away)
    .slice(0, most)
    .map(({ city }) => city)
}
