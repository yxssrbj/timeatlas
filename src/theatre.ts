/** The scene for one war in one year: who marches where, along what road, and where it
 *  goes up in smoke.
 *
 *  Stylised on purpose. The sources tell us who fought, where a battle was, when, and
 *  sometimes how many were there — never the road an army actually took. So the route is
 *  drawn as the plain way from a side's heartland to the fighting, and the figures are a
 *  reading of the war, never a count of troops. */

import { eraOf, type Era, type Kind } from './figures.ts'
import type { Battle } from './conflicts.ts'

export type Point = [number, number]

/** The road a side takes: its homeland first, then the battles in the order they were
 *  fought. Where Wikidata says which war a battle belonged to, this is the campaign. */
export type Route = { id: string; side: number; points: Point[]; sea: boolean }

export type Column = {
  id: string
  side: number
  route: string
  kind: Kind
  /** Which figure of that kind, so neighbouring lanes aren't the same shape. */
  variant: number
  /** Across the line of march, in degrees, so columns don't walk on each other. */
  lane: number
  /** Where this figure starts in the loop, 0 to 1. */
  delay: number
}

export type Blast = { id: string; name: string; at: Point; men?: number }
export type Scene = { era: Era; routes: Route[]; columns: Column[]; blasts: Blast[]; might: number }

/** A battle this far from every belligerent is someone else's war. */
const REACH = 25

const mean = (points: Point[]): Point => [
  points.reduce((sum, p) => sum + p[0], 0) / points.length,
  points.reduce((sum, p) => sum + p[1], 0) / points.length,
]

const apart = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1])

/** Thin a long campaign down to a road the eye can follow, keeping the last stop. */
const everyNth = <T,>(all: T[], n: number): T[] =>
  all.filter((_, i) => i % n === 0 || i === all.length - 1)

/** How many columns a side sends. Wikidata gives the size of some battles and the dead of
 *  others; four dead stand for a man present, which is the usual order of things. Without
 *  a number we show three and say so, rather than implying a count we don't have. */
export function lanesFor(might: number): number {
  if (!might) return 3
  if (might >= 150_000) return 5
  if (might >= 50_000) return 4
  if (might >= 10_000) return 3
  return 2
}

export function buildScene(
  year: number,
  sides: { name: string; at: Point }[],
  battles: Battle[],
  atSea: (p: Point) => boolean,
  war?: string,
): Scene {
  const era = eraOf(year)

  // Wikidata names the war most battles belonged to. Where it does, those are the war's
  // battles and no others; where it doesn't, fall back to what was fought within reach of
  // the people fighting.
  const own = war ? battles.filter((b) => b.of?.includes(war)) : []
  const mine = own.length
    ? own
    : battles.filter((b) => sides.some((s) => apart(s.at, [b.lon, b.lat]) < REACH))

  const blasts = [...mine]
    .sort((a, b) => (a.day ?? '').localeCompare(b.day ?? ''))
    .map((b) => ({
      id: b.id,
      name: b.name,
      at: [b.lon, b.lat] as Point,
      men: b.men ?? (b.dead ? b.dead * 4 : undefined),
    }))

  const might = blasts.reduce((most, b) => Math.max(most, b.men ?? 0), 0)
  const lanes = lanesFor(might)

  // Too many stops and the road is a scribble; these are the battles it calls at.
  const stops = blasts.length > 8 ? everyNth(blasts, Math.ceil(blasts.length / 8)) : blasts

  const routes: Route[] = []
  const columns: Column[] = []

  if (sides.length > 1 || (stops.length && sides.length)) {
    sides.forEach((side, i) => {
      const ahead: Point[] = stops.length
        ? stops.map((b) => b.at)
        : [mean(sides.filter((_, j) => j !== i).map((s) => s.at))]
      const points = [side.at, ...ahead]
      const half: Point = [
        (points[0][0] + points[1][0]) / 2,
        (points[0][1] + points[1][1]) / 2,
      ]
      const sea = atSea(half)
      const route = { id: side.name, side: i, points, sea }
      routes.push(route)

      const spread = (lanes - 1) / 2
      for (let n = 0; n < lanes; n++) {
        const lane = n - spread
        columns.push({
          id: `${side.name}|${n}`,
          side: i,
          route: route.id,
          kind: sea ? 'ship' : lane === 0 ? 'horse' : Math.abs(lane) >= 2 ? 'heavy' : 'foot',
          variant: n,
          lane: lane * 2.4,
          delay: n / lanes,
        })
      }
      if (era === 'modern')
        columns.push({
          id: `${side.name}|shot`,
          side: i,
          route: route.id,
          kind: 'shot',
          variant: 0,
          lane: 0,
          delay: 0.5,
        })
    })
  }

  return { era, routes, columns, blasts, might }
}
