/** The scene for one war in one year: who marches where, and where it goes up in smoke.
 *
 *  Stylised on purpose. The sources tell us who fought, where a battle was and when — not
 *  the road an army took or how many walked it. So the columns run from one side's heart
 *  toward the other's, and the figures are a reading of the war, never a count of troops. */

import { eraOf, type Era, type Kind } from './figures.ts'
import type { Battle } from './conflicts.ts'

export type Point = [number, number]

export type Column = {
  id: string
  side: number
  kind: Kind
  from: Point
  to: Point
  /** Across the line of march, in degrees, so columns don't walk on each other. */
  lane: number
  /** Where this figure starts in the loop, 0 to 1. */
  delay: number
}

export type Blast = { id: string; at: Point }
export type Scene = { era: Era; columns: Column[]; blasts: Blast[] }

/** A battle this far from every belligerent is someone else's war. */
const REACH = 25

const mean = (points: Point[]): Point => [
  points.reduce((sum, p) => sum + p[0], 0) / points.length,
  points.reduce((sum, p) => sum + p[1], 0) / points.length,
]

const apart = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1])

export function buildScene(
  year: number,
  sides: { name: string; at: Point }[],
  battles: Battle[],
  atSea: (p: Point) => boolean,
): Scene {
  const era = eraOf(year)
  const columns: Column[] = []

  const blasts = battles
    .filter((b) => sides.some((s) => apart(s.at, [b.lon, b.lat]) < REACH))
    .map((b) => ({ id: b.id, at: [b.lon, b.lat] as Point }))

  // The fighting itself is the destination where we know of any; a realm's centroid can
  // be a thousand miles from its war, as Russia's is from Borodino.
  const front = blasts.length ? mean(blasts.map((b) => b.at)) : null

  if (sides.length > 1 || (front && sides.length)) {
    sides.forEach((side, i) => {
      const against =
        front ?? mean(sides.filter((_, j) => j !== i).map((s) => s.at))
      const middle: Point = [(side.at[0] + against[0]) / 2, (side.at[1] + against[1]) / 2]
      const sailing = atSea(middle)
      // Three abreast, staggered, so a column reads as a column and not as one figure.
      for (let lane = -1; lane <= 1; lane++) {
        columns.push({
          id: `${side.name}|${lane}`,
          side: i,
          kind: sailing ? 'ship' : lane === 0 ? 'horse' : 'foot',
          from: side.at,
          to: against,
          lane: lane * 2.5,
          delay: (lane + 1) / 3,
        })
      }
      if (era === 'modern')
        columns.push({
          id: `${side.name}|shot`,
          side: i,
          kind: 'shot',
          from: side.at,
          to: against,
          lane: 0,
          delay: 0.5,
        })
    })
  }

  return { era, columns, blasts }
}
