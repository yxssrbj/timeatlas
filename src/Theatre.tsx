/** The moving part: columns walking toward each other, and smoke where battles were.
 *
 *  Its own component so the frame clock redraws the figures and nothing else — the map
 *  underneath is two hundred paths and has no business re-rendering sixty times a second. */

import { useEffect, useRef, useState } from 'react'
import { geoInterpolate, type GeoProjection } from 'd3-geo'
import { BOX, FIGURES } from './figures.ts'
import type { Point, Scene } from './theatre.ts'

/** Seconds for one march, and for one puff of smoke. */
const MARCH = 7
const PUFF = 2.2

function useClock() {
  const [now, setNow] = useState(0)
  const frame = useRef(0)
  useEffect(() => {
    const began = performance.now()
    const tick = (at: number) => {
      setNow((at - began) / 1000)
      frame.current = requestAnimationFrame(tick)
    }
    frame.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame.current)
  }, [])
  return now
}

/** Shift a line sideways, so three columns walk abreast instead of through each other. */
function lane(from: Point, to: Point, by: number): [Point, Point] {
  const dx = to[0] - from[0]
  const dy = to[1] - from[1]
  const len = Math.hypot(dx, dy) || 1
  const off: Point = [(-dy / len) * by, (dx / len) * by]
  return [
    [from[0] + off[0], from[1] + off[1]],
    [to[0] + off[0], to[1] + off[1]],
  ]
}

type Props = { scene: Scene; projection: GeoProjection; size: number }

export default function Theatre({ scene, projection, size }: Props) {
  const now = useClock()
  const scale = size / BOX

  return (
    <g className="theatre">
      {scene.blasts.map((blast, i) => {
        const at = projection(blast.at)
        if (!at) return null
        // Staggered, so a row of battles doesn't pulse in unison.
        const phase = ((now + i * 0.37) % PUFF) / PUFF
        return (
          <circle
            key={blast.id}
            className="puff"
            cx={at[0]}
            cy={at[1]}
            r={size * (0.3 + phase * 0.9)}
            strokeWidth={size * 0.1 * (1 - phase)}
            opacity={1 - phase}
          />
        )
      })}

      {scene.columns.map((column) => {
        const shot = column.kind === 'shot'
        const [from, to] = lane(column.from, column.to, column.lane)
        const period = shot ? MARCH / 2 : MARCH
        const step = ((now / period + column.delay) % 1)
        // Each side covers its own half; the two meet in the middle.
        const along = geoInterpolate(from, to)(step * 0.5)
        const ahead = geoInterpolate(from, to)(Math.min(step * 0.5 + 0.02, 1))
        const at = projection(along)
        const next = projection(ahead)
        if (!at || !next) return null

        // A shell or missile leaves the ground; everything else keeps its feet on it.
        const lift = shot ? Math.sin(step * Math.PI) * size * 1.6 : 0
        const facing = (Math.atan2(next[1] - at[1], next[0] - at[0]) * 180) / Math.PI
        const turn = shot ? facing : next[0] < at[0] ? 180 : 0

        return (
          <g
            key={column.id}
            className={`column side-${column.side}`}
            opacity={Math.sin(step * Math.PI) * 0.9 + 0.1}
            transform={`translate(${at[0]}, ${at[1] - lift}) rotate(${turn}) scale(${
              shot ? scale * 0.6 : scale
            }) translate(${-BOX / 2}, ${-BOX / 2})`}
          >
            <path d={FIGURES[scene.era][column.kind]} />
          </g>
        )
      })}
    </g>
  )
}
