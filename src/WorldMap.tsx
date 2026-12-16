import { useEffect, useMemo, useRef, useState } from 'react'
import { geoNaturalEarth1, geoPath } from 'd3-geo'
import { select } from 'd3-selection'
import { zoom, zoomIdentity, type ZoomTransform } from 'd3-zoom'
import type { Feature, Geometry } from 'geojson'
import type { Realm, RealmFeatures } from './borders'

export type RealmFeature = Feature<Geometry, Realm>

const LANDS = 6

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

  const path = useMemo(() => {
    if (!width || !height) return null
    const projection = geoNaturalEarth1().fitExtent(
      [
        [8, 8],
        [width - 8, height - 8],
      ],
      { type: 'Sphere' },
    )
    return geoPath(projection)
  }, [width, height])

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
          </g>
        )}
      </svg>
    </div>
  )
}
