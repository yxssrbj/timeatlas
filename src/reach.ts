import type { RealmName } from './borders'
import { FIRST, statusOf } from './status.ts'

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

type Land = { home: number; whole: number; subjects: number }

/** Every realm on one survey, by its name in the chosen year, with what answered to it then. */
function landsIn(names: RealmName[], survey: number, year: number): Map<string, Land> {
  const lands = new Map<string, Land>()
  const drawn = names.flatMap((n) => (n.reach?.[survey] ? [{ ...n, size: n.reach[survey] }] : []))
  if (survey < FIRST) {
    for (const { name, size: [home, whole = home, subjects = 0] } of drawn)
      lands.set(name, { home, whole, subjects })
    return lands
  }
  const held = drawn.map(({ name, under, size: [km2] }) => ({
    ...statusOf({ NAME: name, SUBJECTO: under?.[survey] ?? name }, year),
    km2,
  }))
  for (const { name, km2 } of held) {
    const land = lands.get(name) ?? { home: 0, whole: 0, subjects: 0 }
    lands.set(name, { home: land.home + km2, whole: land.whole + km2, subjects: 0 })
  }
  const counted = new Set<string>()
  for (const { name, under, how, km2 } of held)
    // Iceland shared a king with Denmark; it wasn't Denmark's.
    for (const ruler of how === 'in union with' ? [] : under) {
      const land = lands.get(ruler)
      if (!land) continue
      land.whole += km2
      // Several shapes can be one subject: India and Pakistan were one British Raj.
      if (!counted.has(`${ruler}|${name}`)) land.subjects += 1
      counted.add(`${ruler}|${name}`)
    }
  return lands
}

/** How much of the world a realm held in the chosen year, measured from the nearest survey. */
export function reachOf(
  names: RealmName[],
  name: string,
  survey: number,
  surveys: number[],
  year = survey,
): Reach | undefined {
  const own = names.find((n) => n.name === name)?.reach
  if (!own?.[survey]) return undefined
  const lands = landsIn(names, survey, year)
  const label = statusOf({ NAME: name, SUBJECTO: name }, year).name
  const { home, whole, subjects } = lands.get(label)!
  const all = [...lands.values()]
  const rulers = all.filter((r) => r.subjects > 0)

  const before = surveys.filter((y) => y < survey).at(-1)
  const then =
    before === undefined
      ? undefined
      : (landsIn(names, before, before).get(label)?.home ?? own[before]?.[0])
  const moved = then === undefined ? undefined : home - then
  return {
    home,
    homeRank: 1 + all.filter((r) => r.home > home).length,
    realms: all.length,
    empire: subjects
      ? { whole, subjects, rank: 1 + rulers.filter((r) => r.whole > whole).length, rulers: rulers.length }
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
