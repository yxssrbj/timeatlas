import { useEffect, useMemo, useRef, useState } from 'react'
import { geoNaturalEarth1, geoPath } from 'd3-geo'
import { select } from 'd3-selection'
import { zoom, zoomIdentity, type ZoomTransform } from 'd3-zoom'
import type { Feature, Geometry } from 'geojson'
import type { Realm, RealmFeatures } from './borders'
import { SEAS } from './seas'

export type RealmFeature = Feature<Geometry, Realm>

const LANDS = 6
/** A label needs about this much room on screen before it's worth drawing. */
const LABEL_ROOM = 1100

/** Stable muted fill per realm, so a country keeps its colour across years. */
function landOf(name: string): string {
  let h = 0
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) | 0
  return `var(--land-${(Math.abs(h) % LANDS) + 1})`
}

function useSize(ref: React.RefObject<HTMLElement | null>) {
  const [size, setSize] = useState({ width: 0, height: 0 })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      setSize({ width, height })
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref])
  return size
}

type Props = {
  features: RealmFeatures | undefined
  selected: RealmFeature | null
  onHover: (realm: RealmFeature | null, at: { x: number; y: number }) => void
  onSelect: (realm: RealmFeature | null) => void
}

export default function WorldMap({ features, selected, onHover, onSelect }: Props) {
  const hostRef = useRef<HTMLDivElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const { width, height } = useSize(hostRef)
  const [transform, setTransform] = useState<ZoomTransform>(zoomIdentity)

  const projection = useMemo(() => {
    if (!width || !height) return null
    return geoNaturalEarth1().fitExtent(
      [
        [8, 8],
        [width - 8, height - 8],
      ],
      { type: 'Sphere' },
    )
  }, [width, height])

  const path = useMemo(() => (projection ? geoPath(projection) : null), [projection])

  /** One label per realm, placed on its largest piece. */
  const realmLabels = useMemo(() => {
    if (!path || !features) return []
    const biggest = new Map<string, { name: string; x: number; y: number; room: number }>()
    for (const realm of features.features) {
      const room = path.area(realm)
      const [x, y] = path.centroid(realm)
      if (!room || Number.isNaN(x)) continue
      const seen = biggest.get(realm.properties.NAME)
      if (!seen || room > seen.room) biggest.set(realm.properties.NAME, { name: realm.properties.NAME, x, y, room })
    }
    return [...biggest.values()]
  }, [path, features])

  const seaLabels = useMemo(() => {
    if (!projection) return []
    return SEAS.flatMap((sea) => {
      const at = projection([sea.lon, sea.lat])
      return at ? [{ ...sea, x: at[0], y: at[1] }] : []
    })
  }, [projection])

  useEffect(() => {
    if (!svgRef.current) return
    const behaviour = zoom<SVGSVGElement, unknown>()
      .scaleExtent([1, 24])
      .on('zoom', (event) => setTransform(event.transform))
    select(svgRef.current).call(behaviour)
    return () => {
      select(svgRef.current!).on('.zoom', null)
    }
  }, [])

  const k = transform.k
  // The whole group is scaled, so divide to keep type the same size on screen.
  const type = (size: number) => size / k
  const seaDepth = k < 1.8 ? 1 : k < 3.5 ? 2 : 3

  /** Greedy placement: seas first, then the biggest realms, dropping anything that
   *  would land off screen or on top of a label already placed. */
  const placed = useMemo(() => {
    const taken: number[][] = []
    const out: {
      key: string
      kind: 'sea' | 'realm'
      x: number
      y: number
      font: number
      spacing: number
      text: string
    }[] = []

    const fits = (x: number, y: number, font: number, text: string) => {
      const w = text.length * font * 0.52
      const h = font * 1.15
      const sx = transform.applyX(x)
      const sy = transform.applyY(y)
      if (sx - w / 2 < 4 || sx + w / 2 > width - 4 || sy - h < 4 || sy + h > height - 4) return false
      const box = [sx - w / 2, sy - h / 2, sx + w / 2, sy + h / 2]
      if (taken.some((t) => box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1]))
        return false
      taken.push(box)
      return true
    }

    for (const sea of seaLabels.filter((s) => s.rank <= seaDepth).sort((a, b) => a.rank - b.rank)) {
      const font = sea.rank === 1 ? 13 : 10.5
      if (fits(sea.x, sea.y, font, sea.name))
        out.push({
          key: `sea-${sea.name}`,
          kind: 'sea',
          x: sea.x,
          y: sea.y,
          font: type(font),
          spacing: type(sea.rank === 1 ? 2.2 : 1.2),
          text: sea.name,
        })
    }

    for (const label of realmLabels
      .filter((l) => l.room * k * k > LABEL_ROOM)
      .sort((a, b) => b.room - a.room)) {
      if (fits(label.x, label.y, 10.5, label.name))
        out.push({
          key: `realm-${label.name}`,
          kind: 'realm',
          x: label.x,
          y: label.y,
          font: type(10.5),
          spacing: type(0.4),
          text: label.name,
        })
    }

    return out
  }, [seaLabels, realmLabels, transform, width, height, k, seaDepth])

  return (
    <div ref={hostRef} style={{ position: 'absolute', inset: 0 }}>
      <svg ref={svgRef} className="map" width={width} height={height}>
        {path && (
          <g transform={transform.toString()}>
            <path className="sphere" d={path({ type: 'Sphere' }) ?? undefined} />
            {features?.features.map((realm, i) => (
              <path
                key={`${realm.properties.NAME}-${i}`}
                className={`realm${realm === selected ? ' selected' : ''}`}
                fill={landOf(realm.properties.NAME)}
                d={path(realm) ?? undefined}
                onMouseMove={(e) => onHover(realm, { x: e.clientX, y: e.clientY })}
                onMouseLeave={() => onHover(null, { x: 0, y: 0 })}
                onClick={() => onSelect(realm)}
              />
            ))}

            <g className="labels">
              {placed.map((label) => (
                <text
                  key={label.key}
                  className={label.kind === 'sea' ? 'sea-label' : 'realm-label'}
                  x={label.x}
                  y={label.y}
                  fontSize={label.font}
                  letterSpacing={label.spacing}
                  strokeWidth={label.kind === 'realm' ? type(2.6) : undefined}
                >
                  {label.text}
                </text>
              ))}
            </g>
          </g>
        )}
      </svg>
    </div>
  )
}
