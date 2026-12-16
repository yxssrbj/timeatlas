/** The scene for one war in one year: who marches where, along what road, and where it
 *  goes up in smoke.
 *
 *  Stylised on purpose. The sources tell us who fought, where a battle was, when, and
 *  sometimes how many were there — never the road an army actually took. So the route is
 *  drawn as the plain way from a side's heartland to the fighting, and the figures are a
 *  reading of the war, never a count of troops. */

import { eraOf, type Era, type Kind } from './figures.ts'
import { geoInterpolate } from 'd3-geo'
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
  /** Across the line of march, in figure widths, so columns don't walk on each other. */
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
/** How many columns a side sends. Wikidata gives the size of some battles and the dead of
 *  others; where only the dead are known we count four present for every death. Without
 *  a number we show three and say so, rather than implying a count we don't have. */
export function lanesFor(might: number): number {
  if (!might) return 3
  if (might >= 150_000) return 5
  if (might >= 50_000) return 4
  if (might >= 10_000) return 3
  return 2
}

/** Where along a road, as a line of screen points, a column has got to at `t` (0 to 1),
 *  and which way it is facing. `off` holds it abreast of the road rather than on it. */
export function walk(road: [number, number][], t: number, off: number) {
  const last = road.length - 1
  const i = Math.min(last - 1, Math.max(0, Math.floor(t * last)))
  const into = t * last - i
  const [ax, ay] = road[i]
  const [bx, by] = road[i + 1]
  const len = Math.hypot(bx - ax, by - ay) || 1
  return {
    x: ax + (bx - ax) * into + (-(by - ay) / len) * off,
    y: ay + (by - ay) * into + ((bx - ax) / len) * off,
    turn: (Math.atan2(by - ay, bx - ax) * 180) / Math.PI,
  }
}

/** Where a side's column comes onto the map: its homeland, or, when that is half a world
 *  from the fighting, a point on the way in. Britain's army marched to Kabul, but drawing
 *  the road from London scattered figures across Eurasia. */
export function enterNear(home: Point, field: Point, reach = REACH): Point {
  const away = apart(home, field)
  if (away <= reach) return home
  return geoInterpolate(home, field)(1 - reach / away) as Point
}

export function buildScene(
  year: number,
  sides: { name: string; at: Point }[],
  battles: Battle[],
  atSea: (p: Point) => boolean,
  war?: string,
): Scene {
  const era = eraOf(year)

  // A named war shows its own battles and no others. Guessing by distance put the Battle
  // of Mont Mouchet, in central France, into a war fought in Macedonia: 1,034 of the 1,446
  // wars have no battle naming them, so the guess was the usual case, not the rare one.
  const mine = war
    ? battles.filter((b) => b.of?.includes(war))
    : battles.filter((b) => sides.some((s) => apart(s.at, [b.lon, b.lat]) < REACH))

  const blasts = [...mine]
    .sort((a, b) => (a.day || '9').localeCompare(b.day || '9'))
    .map((b) => ({
      id: b.id,
      name: b.name,
      at: [b.lon, b.lat] as Point,
      men: b.men ?? (b.dead ? b.dead * 4 : undefined),
    }))

  const might = blasts.reduce((most, b) => Math.max(most, b.men ?? 0), 0)
  const lanes = lanesFor(might)

  // Too many stops and the road is a scribble, so it calls at the eight biggest. Keeping
  // every nth instead dropped Borodino, which is the one stop nobody would leave out.
  const stops =
    blasts.length > 8
      ? [...blasts]
          .sort((a, b) => (b.men ?? 0) - (a.men ?? 0))
          .slice(0, 8)
          .sort((a, b) => blasts.indexOf(a) - blasts.indexOf(b))
      : blasts

  const routes: Route[] = []
  const columns: Column[] = []

  // A coalition can run to a dozen members. Drawing them all sent columns marching from
  // Canada, Norway and Australia across the world: the four nearest tell the same story.
  const near = stops.length
    ? [...sides].sort((a, b) => apart(a.at, stops[0].at) - apart(b.at, stops[0].at)).slice(0, 4)
    : sides.slice(0, 4)

  if (near.length > 1 || (stops.length && near.length)) {
    near.forEach((side, i) => {
      const ahead: Point[] = stops.length
        ? stops.map((b) => b.at)
        : [mean(near.filter((_, j) => j !== i).map((s) => s.at))]
      const points = [enterNear(side.at, ahead[0]), ...ahead]
      const half: Point = [
        (points[0][0] + points[1][0]) / 2,
        (points[0][1] + points[1][1]) / 2,
      ]
      const sea = atSea(half)
      const route = { id: side.name, side: i, points, sea }
      routes.push(route)

      const spread = (lanes - 1) / 2
      // Each side keeps to its own side of the road: after the first leg the two roads
      // share every point, so without this the armies march inside each other.
      const theirs = (i - (near.length - 1) / 2) * (lanes + 1)
      for (let n = 0; n < lanes; n++) {
        const lane = n - spread + theirs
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
