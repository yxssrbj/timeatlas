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
    const taken: number[][] = []
    // A label is a box, not a point: "Battles of Vilnius (1812)" is eight times as wide as
    // it is tall, so measuring from the middle let two long names sit on top of each other.
    const room = (at: [number, number] | null, text: string, font: number, below: boolean) => {
      if (!at) return false
      const w = text.length * font * 0.52
      const h = font * 1.2
      const x = at[0] + (below ? 0 : w / 2 + font * 0.5)
      const y = at[1] + (below ? font * 1.9 : 0)
      const box = [x - w / 2, y - h, x + w / 2, y + h * 0.4]
      if (taken.some((t) => box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1]))
        return false
      taken.push(box)
      return true
    }
    // Towns are placed first and battles around them, so no name lands on another.
    for (const town of towns)
      if (room(projection([town.lon, town.lat]), town.name, size * 0.55, false)) picked.add(town.id)
    for (const blast of [...scene.blasts].sort((a, b) => (b.men ?? 0) - (a.men ?? 0))) {
      if (picked.size >= towns.length + 5) break
      if (room(projection(blast.at), blast.name, size * 0.62, true)) picked.add(blast.id)
    }
    return picked
  }, [scene, towns, projection, size])

  return (
    <g className="theatre">
      <defs>
        <filter id="march-glow" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation={size * 0.3} />
        </filter>
      </defs>

      {scene.routes.map((route) => {
        const points = roads.get(route.id)
        if (!points || points.length < 2) return null
        const d = points.map((p, i) => `${i ? 'L' : 'M'}${p[0]},${p[1]}`).join('')
        // The head of the arrow, turned into the last leg of the march.
        const [bx, by] = points[points.length - 1]
        const [ax, ay] = points[points.length - 2]
        const head = (Math.atan2(by - ay, bx - ax) * 180) / Math.PI
        return (
          <g key={route.id} className={`march side-${route.side}${route.sea ? ' by-sea' : ''}`}>
            <path className="haze" d={d} strokeWidth={size * 0.6} filter="url(#march-glow)" />
            <path className="road" d={d} strokeWidth={size * 0.2} />
            <path
              className="dashes"
              d={d}
              strokeWidth={size * 0.22}
              strokeDasharray={route.sea ? `${size * 0.5} ${size * 0.45}` : `${size * 0.14} ${size * 0.3}`}
              strokeDashoffset={-now * size * 0.4}
            />
            <path
              className="head"
              transform={`translate(${bx}, ${by}) rotate(${head}) scale(${size * 0.055})`}
              d="M0,0 L-14,7 L-10,0 L-14,-7 Z"
            />
          </g>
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
            {named.has(town.id) && (
              <text
                x={at[0] + size * 0.45}
                y={at[1] + size * 0.26}
                fontSize={size * 0.55}
                strokeWidth={size * 0.13}
              >
                {town.name}
              </text>
            )}
          </g>
        )
      })}

      {scene.blasts.map((blast, i) => {
        const at = projection(blast.at)
        if (!at) return null
        const breath = ((now + i * 0.53) % SMOKE) / SMOKE
        return (
          <g key={blast.id} className="strike">
            {/* A plume rises over the battles the map names. Every field smoking at once
                was a grey mass across half of Russia, not a map. */}
            {named.has(blast.id) &&
              [0, 1, 2, 3, 4, 5].map((wisp) => {
              const lift = (breath + wisp / 6) % 1
                return (
                  <circle
                    key={wisp}
                    className="smoke"
                    cx={at[0] + Math.sin((lift + wisp) * 2.4) * size * (0.3 + lift * 0.8)}
                    cy={at[1] - lift * size * 3.6}
                    r={size * (0.3 + lift * 1.1)}
                    opacity={(1 - lift) * 0.4}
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
                strokeWidth={size * 0.14}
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
