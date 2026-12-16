/** The moving part: the road each side takes, the columns walking it, and the smoke over
 *  the battles — drawn in the manner of a documentary atlas, in parchment colours.
 *
 *  Its own component so the frame clock redraws the figures and nothing else: the map
 *  underneath is two hundred paths and has no business re-rendering sixty times a second. */

import { useEffect, useMemo, useRef, useState } from 'react'
import { geoInterpolate, type GeoProjection } from 'd3-geo'
import { BATTLE_MARK, BOX, CITY_MARK, figureOf } from './figures.ts'
import { walk, type Point, type Scene } from './theatre.ts'
import type { City } from './cities.ts'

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

type Props = { scene: Scene; towns: City[]; projection: GeoProjection; size: number }

export default function Theatre({ scene, towns, projection, size }: Props) {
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
  const named = useMemo(() => {
    const picked = new Set<string>()
    const taken: [number, number][] = []
    for (const blast of [...scene.blasts].sort((a, b) => (b.men ?? 0) - (a.men ?? 0))) {
      if (picked.size >= 5) break
      const spot = projection(blast.at)
      if (!spot) continue
      if (taken.some((p) => Math.hypot(p[0] - spot[0], p[1] - spot[1]) < size * 7)) continue
      taken.push(spot)
      picked.add(blast.id)
    }
    return picked
  }, [scene, projection, size])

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

      {towns.map((town) => {
        const at = projection([town.lon, town.lat])
        if (!at) return null
        return (
          <g key={town.id} className="town">
            <g
              transform={`translate(${at[0]}, ${at[1]}) scale(${scale * 0.6}) translate(${-BOX / 2}, ${-BOX / 2})`}
            >
              <path d={CITY_MARK} />
            </g>
            <text x={at[0] + size * 0.45} y={at[1] + size * 0.26} fontSize={size * 0.55}>
              {town.name}
            </text>
          </g>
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
        const here = walk(points, step, column.lane * size * 0.45)

        // A shell or a missile leaves the ground; everything else keeps its feet on it.
        const lift = shot ? Math.sin(step * Math.PI) * size * 1.8 : 0
        // A walking figure bobs a little; a ship rolls.
        const bob = shot ? 0 : Math.sin(now * 5 + column.delay * 9) * size * 0.07
        // Heading west, a figure is mirrored, never rotated: rotating puts it on its head.
        const west = Math.abs(here.turn) > 90
        const turn = shot ? here.turn : 0
        const wide = (shot ? scale * 0.55 : scale) * (!shot && west ? -1 : 1)

        return (
          <g
            key={column.id}
            className={`column side-${column.side}`}
            opacity={Math.min(1, Math.sin(step * Math.PI) * 2.6)}
            transform={`translate(${here.x}, ${here.y - lift + bob}) rotate(${turn}) scale(${wide}, ${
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
