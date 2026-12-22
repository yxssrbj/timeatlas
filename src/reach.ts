import type { RealmName } from './borders'

export type Reach = {
  home: number
  homeRank: number
  /** How many realms that year's map ranks. */
  realms: number
  /** Only for realms others answer to, ranked among themselves. */
  empire?: { whole: number; subjects: number; rank: number; rulers: number }
  /** Missing on the first survey; `change` is missing when the name is new to this one. */
  since?: { year: number; change?: number }
}

/** Each survey redraws unmoved borders a little: France "gains" 13,000 km² by 1960. Below 5%
 *  that isn't a change, unless it is too big to be a redrawing, as Russia's share of Poland is. */
const redrawn = (moved: number, then: number) => Math.abs(moved) < Math.min(then * 0.05, 100_000)

/** How much of the world a realm held in one survey, measured from the map. */
export function reachOf(
  names: RealmName[],
  name: string,
  year: number,
  surveys: number[],
): Reach | undefined {
  const own = names.find((n) => n.name === name)?.reach
  const now = own?.[year]
  if (!now) return undefined
  const [home, whole, subjects] = now
  const all = names.flatMap((n) => (n.reach?.[year] ? [n.reach[year]] : []))
  const rulers = all.filter((r) => r[2] > 0)

  const before = surveys.filter((y) => y < year).at(-1)
  const then = before === undefined ? undefined : own[before]?.[0]
  const moved = then === undefined ? undefined : home - then
  return {
    home,
    homeRank: 1 + all.filter((r) => r[0] > home).length,
    realms: all.length,
    empire: subjects
      ? { whole, subjects, rank: 1 + rulers.filter((r) => r[1] > whole).length, rulers: rulers.length }
      : undefined,
    since:
      before === undefined
        ? undefined
        : { year: before, change: moved !== undefined && redrawn(moved, then!) ? 0 : moved },
  }
}

/** Two figures' worth: the borders are not drawn finely enough to claim more. */
export const km2 = (area: number): string =>
  area >= 1e6
    ? `${(area / 1e6).toFixed(1)} million km²`
    : `${Number(area.toPrecision(2)).toLocaleString('en')} km²`
