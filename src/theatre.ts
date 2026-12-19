/** The campaign for one war: the battles it fought in date order, and the side whose
 *  arrow walks them.
 *
 *  Stylised on purpose. The sources tell us who fought, where a battle was, when, and
 *  sometimes how many were there — never the road an army took, nor who won. So the arrow
 *  is drawn as the plain way from the attacker's side of the map through its battles. */

import { geoDistance, geoInterpolate } from 'd3-geo'
import type { Battle } from './conflicts.ts'

export type Point = [number, number]

export type Blast = { id: string; name: string; at: Point; day: string; men?: number }

export type Scene = {
  /** The side the arrow belongs to, and where it comes onto the map. */
  attacker: { name: string; side: number; entry: Point } | undefined
  /** The battles the arrow walks: dated, in the order they were fought. */
  stops: Blast[]
}

/** Degrees: farther than this from the fighting, an army comes onto the map on the way in. */
const REACH = 25
/** More stops than this and the arrow is a scribble. */
const MOST_STOPS = 12

const apart = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1])

/** Where a side's arrow comes onto the map: its homeland, or, when that is half a world
 *  from the fighting, a point on the way in. Britain's army marched to Kabul, but drawing
 *  the road from London ran the arrow across Eurasia. */
export function enterNear(home: Point, field: Point, reach = REACH): Point {
  const away = apart(home, field)
  if (away <= reach) return home
  return geoInterpolate(home, field)(1 - reach / away) as Point
}

/** A war's dated battles in the order they were fought. Too many and it calls at the
 *  biggest; keeping every nth instead dropped Borodino, the one stop nobody would leave out. */
export function campaign(battles: Battle[], war: string): Blast[] {
  const dated = battles
    .filter((b) => b.of.includes(war) && b.day.length > 4)
    .sort((a, b) => a.day.localeCompare(b.day))
    .map((b) => ({
      id: b.id,
      name: b.name,
      at: [b.lon, b.lat] as Point,
      day: b.day,
      // Where only the dead are known, count four present for every death.
      men: b.men ?? (b.dead ? b.dead * 4 : undefined),
    }))
  if (dated.length <= MOST_STOPS) return dated
  const biggest = new Set([...dated].sort((a, b) => (b.men ?? 0) - (a.men ?? 0)).slice(0, MOST_STOPS))
  return dated.filter((b) => biggest.has(b))
}

/** Which legs of a march head home: one that ends nearer the start than the furthest point
 *  reached so far is the way back, and is drawn as a retreat. */
export function retreats(points: Point[]): boolean[] {
  let furthest = 0
  return points.slice(1).map((p) => {
    const reach = geoDistance(points[0], p)
    const back = reach < furthest * 0.92
    furthest = Math.max(furthest, reach)
    return back
  })
}

/** `holds(side, point)` says whether a side's land covers a point. The side the first
 *  battle was fought on defends; the arrow is the nearest side that doesn't. */
export function buildScene(
  sides: { name: string; at: Point }[],
  battles: Battle[],
  war: string,
  holds: (side: string, at: Point) => boolean,
): Scene {
  const stops = campaign(battles, war)
  if (!stops.length) return { attacker: undefined, stops }
  const first = stops[0].at
  const byNearness = [...sides].sort((a, b) => apart(a.at, first) - apart(b.at, first))
  const attacker = byNearness.find((s) => !holds(s.name, first)) ?? byNearness[0]
  return {
    attacker: attacker && {
      name: attacker.name,
      side: sides.indexOf(attacker),
      entry: enterNear(attacker.at, first),
    },
    stops,
  }
}
