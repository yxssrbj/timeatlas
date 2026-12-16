/** The capitals, built at release time by scripts/build-cities.mjs. */

import type { Point } from './theatre.ts'

export type City = { id: string; name: string; lon: number; lat: number; from?: number; pop?: number }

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
    .filter((c) => (c.from ?? -4000) <= year)
    .map((c) => ({ city: c, away: near(c) }))
    .filter(({ away }) => away < 6)
    .sort((a, b) => a.away - b.away)
    .slice(0, most)
    .map(({ city }) => city)
}
