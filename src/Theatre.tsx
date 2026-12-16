/** The moving part: the road each side takes, the columns walking it, and the smoke over
 *  the battles — drawn in the manner of a documentary atlas, in parchment colours.
 *
 *  Its own component so the frame clock redraws the figures and nothing else: the map
 *  underneath is two hundred paths and has no business re-rendering sixty times a second. */

import { useEffect, useMemo, useRef, useState } from 'react'
import { geoInterpolate, type GeoProjection } from 'd3-geo'
import { BATTLE_MARK, BOX, figureOf } from './figures.ts'
import type { Point, Scene } from './theatre.ts'

/** Seconds for one march, for a shell, and for one breath of smoke. */
const MARCH = 9
const FLIGHT = 3.5
const SMOKE = 3.4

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

/** The road, as a line of screen points: each leg a great circle, so it bends as the map
 *  does, and the whole thing dense enough to walk along step by step. */
function road(points: Point[], projection: GeoProjection, perLeg = 14) {
  const out: [number, number][] = []
  for (let i = 0; i < points.length - 1; i++) {
    const walk = geoInterpolate(points[i], points[i + 1])
    for (let step = 0; step <= perLeg; step++) {
      if (i && !step) continue
      const at = projection(walk(step / perLeg))
      if (at) out.push(at)
    }
  }
  return out
}

/** Where along the road a column has got to, and which way it is facing. */
function at(road: [number, number][], t: number, lane: number) {
  const last = road.length - 1
  const i = Math.min(last - 1, Math.max(0, Math.floor(t * last)))
  const into = t * last - i
  const [ax, ay] = road[i]
  const [bx, by] = road[i + 1]
  const x = ax + (bx - ax) * into
  const y = ay + (by - ay) * into
  const len = Math.hypot(bx - ax, by - ay) || 1
  // Abreast of the road, not on top of it.
  return {
    x: x + ((-(by - ay) / len) * lane),
    y: y + (((bx - ax) / len) * lane),
    turn: (Math.atan2(by - ay, bx - ax) * 180) / Math.PI,
  }
}

type Props = { scene: Scene; projection: GeoProjection; size: number }

export default function Theatre({ scene, projection, size }: Props) {
  const now = useClock()
  const scale = size / BOX

  // The roads in screen points, laid out once per scene rather than once per frame.
  const roads = useMemo(
    () => new Map(scene.routes.map((r) => [r.id, road(r.points, projection)])),
    [scene, projection],
  )

  // Every battle gets its swords, but only a few get their name: a dozen labels over
  // central Europe is a smudge, not a map. Biggest first, and never two on top of
  // each other.
  const named = new Set<string>()
  const taken: [number, number][] = []
  for (const blast of [...scene.blasts].sort((a, b) => (b.men ?? 0) - (a.men ?? 0))) {
    if (named.size >= 5) break
    const at = projection(blast.at)
    if (!at) continue
    if (taken.some((p) => Math.hypot(p[0] - at[0], p[1] - at[1]) < size * 7)) continue
    taken.push(at)
    named.add(blast.id)
  }

  return (
    <g className="theatre">
      {scene.routes.map((route) => {
        const points = roads.get(route.id)
        if (!points || points.length < 2) return null
        const d = points.map((p, i) => `${i ? 'L' : 'M'}${p[0]},${p[1]}`).join('')
        return (
          <path
            key={route.id}
            className={`road side-${route.side}${route.sea ? ' by-sea' : ''}`}
            d={d}
            strokeWidth={size * 0.16}
            strokeDasharray={route.sea ? `${size * 0.5} ${size * 0.45}` : `${size * 0.1} ${size * 0.35}`}
            strokeDashoffset={-now * size * 0.35}
          />
        )
      })}

      {scene.blasts.map((blast, i) => {
        const at = projection(blast.at)
        if (!at) return null
        const breath = ((now + i * 0.53) % SMOKE) / SMOKE
        return (
          <g key={blast.id} className="strike">
            {/* Smoke, three wisps lifting off the field and thinning as they go. */}
            {[0, 1, 2].map((wisp) => {
              const lift = (breath + wisp / 3) % 1
              return (
                <circle
                  key={wisp}
                  className="smoke"
                  cx={at[0] + Math.sin((lift + wisp) * 3) * size * 0.35}
                  cy={at[1] - lift * size * 2.4}
                  r={size * (0.22 + lift * 0.5)}
                  opacity={(1 - lift) * 0.5}
                />
              )
            })}
            <g
              className="mark"
              transform={`translate(${at[0]}, ${at[1]}) scale(${scale * 0.85}) translate(${-BOX / 2}, ${-BOX / 2})`}
            >
              <path d={BATTLE_MARK} />
            </g>
            {named.has(blast.id) && (
              <text
                className="strike-name"
                x={at[0]}
                y={at[1] + size * 1.15}
                fontSize={size * 0.62}
              >
                {blast.name}
              </text>
            )}
          </g>
        )
      })}

      {scene.columns.map((column) => {
        const points = roads.get(column.route)
        if (!points || points.length < 2) return null
        const shot = column.kind === 'shot'
        const step = (now / (shot ? FLIGHT : MARCH) + column.delay) % 1
        const here = at(points, step, column.lane * size * 0.45)

        // A shell or a missile leaves the ground; everything else keeps its feet on it.
        const lift = shot ? Math.sin(step * Math.PI) * size * 1.8 : 0
        // A walking figure bobs a little; a ship rolls.
        const bob = shot ? 0 : Math.sin(now * 5 + column.delay * 9) * size * 0.07
        const turn = shot ? here.turn : Math.abs(here.turn) > 90 ? 180 : 0

        return (
          <g
            key={column.id}
            className={`column side-${column.side}`}
            opacity={Math.min(1, Math.sin(step * Math.PI) * 2.6)}
            transform={`translate(${here.x}, ${here.y - lift + bob}) rotate(${turn}) scale(${
              shot ? scale * 0.55 : scale
            }) translate(${-BOX / 2}, ${-BOX / 2})`}
          >
            <path d={figureOf(scene.era, column.kind, column.variant)} />
          </g>
        )
      })}
    </g>
  )
}
