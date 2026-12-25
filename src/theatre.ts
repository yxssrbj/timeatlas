/** The battles of one war in the order they were fought, which the map joins with a line.
 *
 *  That order is all the line says. No source records who attacked or the road an army took,
 *  so neither is drawn: it once set out from the nearest side that didn't own the first
 *  battlefield, which had Finland attacking in the Winter War. */

import type { Battle } from './conflicts.ts'

export type Point = [number, number]

export type Stop = { id: string; name: string; at: Point; day: string }

/** More stops than this and the line is a scribble. */
const MOST_STOPS = 12

/** A war's dated battles in the order they were fought. Too many and it calls at the best
 *  known; keeping every nth instead dropped Borodino, the one stop nobody would leave out,
 *  and going by numbers present kept WWII's earliest, since almost none are recorded. */
export function campaign(battles: Battle[], war: string): Stop[] {
  return battles
    .filter((b) => b.of.includes(war) && b.day.length > 4)
    .sort((a, b) => (b.fame ?? 0) - (a.fame ?? 0))
    .slice(0, MOST_STOPS)
    .sort((a, b) => a.day.localeCompare(b.day))
    .map((b) => ({ id: b.id, name: b.name, at: [b.lon, b.lat] as Point, day: b.day }))
}

/** Screen points as an SVG path, lifted wherever two neighbours are `far` apart: that is the
 *  date line, where the next point is at the other edge of the map. */
export const pathOf = (line: Point[], far: number) =>
  line.map((p, i) => `${i && Math.abs(p[0] - line[i - 1][0]) < far ? 'L' : 'M'}${p[0]},${p[1]}`).join('')

export type Box = [Point, Point]

/** On a portrait screen the whole world is a thin strip; open instead on `region`, as wide as
 *  the screen allows, without pulling the world's edge into view. Null if no zoom is needed. */
export function openingView([[x0], [x1]]: Box, [[r0, s0], [r1, s1]]: Box, width: number, height: number) {
  const k = Math.min(width / (r1 - r0), (height * 0.85) / (s1 - s0))
  if (k < 1.25) return null
  const x = Math.min(-x0 * k, Math.max(width - x1 * k, width / 2 - ((r0 + r1) / 2) * k))
  return { k, x, y: height / 2 - ((s0 + s1) / 2) * k }
}
