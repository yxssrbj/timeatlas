import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { geoBounds, geoContains, geoGraticule10, geoNaturalEarth1, geoPath } from 'd3-geo'
import { select } from 'd3-selection'
import { zoom, zoomIdentity, type ZoomBehavior, type ZoomTransform } from 'd3-zoom'
import type { Feature, Geometry } from 'geojson'
import type { Gain, Realm, RealmFeatures } from './borders'
import type { Battle } from './conflicts'
import { SEAS } from './seas'
import Replay from './Replay.tsx'
import { campaign, openingView } from './theatre.ts'
import { citiesNear, type City } from './cities.ts'
import { BREAKTHROUGHS, reached, spread, type Breakthrough } from './breakthroughs.ts'
import { eraOf, ERAS, fillOf, type Look } from './look.ts'
import { statusOf } from './status.ts'
import { inBounds, rulerAt, type Holdings, type ProvinceFeatures } from './provinces.ts'

export type RealmFeature = Feature<Geometry, Realm>
export type Ground = { province: string; ruler: string }

/** A label needs about this much room on screen before it's worth drawing. */
const LABEL_ROOM = 1100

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
  /** Coast, borders by weight, and a hue per realm that its neighbours don't share. */
  look: Look | undefined
  selected: RealmFeature | null
  /** Set by the search box: the realm to bring into view. */
  focus: RealmFeature | null
  battles: Battle[]
  /** Every battle in the data: a war's campaign runs across years, not just the one shown. */
  allBattles: Battle[]
  /** Realms fighting the war under the pointer, and the year they're fighting in. */
  atWar: Set<string>
  year: number
  /** The lit war, so the map can show its own battles and the road between them. */
  warId: string | undefined
  /** The lit war is the chosen one: its line stands still and its battles can be picked. */
  still: boolean
  picked: string | undefined
  cities: City[]
  /** The city or birthplace searched for. */
  spot: { name: string; lon: number; lat: number } | null
  /** Land taken since the survey before, glowing once when the survey comes up. */
  gains: Gain[]
  gainsYear: number | undefined
  /** The province layer, loaded only once someone turns it on. */
  provinces: ProvinceFeatures | undefined
  holdings: Holdings | undefined
  /** The surveyed year the provinces are coloured for — not the year on the slider. */
  snapshot: number | null
  /** Whether to show the breakthroughs, and the one whose card is open. */
  findsOn: boolean
  found: Breakthrough | null
  onFindHover: (find: Breakthrough | null, at: { x: number; y: number }) => void
  onFindPick: (find: Breakthrough) => void
  onBattleHover: (battle: Battle | null, at: { x: number; y: number }) => void
  onBattlePick: (battle: Battle) => void
  /** `ruler` is who held the province under the pointer, when the province layer is on. */
  onHover: (realm: RealmFeature | null, at: { x: number; y: number }, ruler?: string) => void
  /** A province where the realm layer draws nothing: sea to Historical Basemaps, land to
   *  Chronas. Only fires while the province layer is on. */
  onGroundHover: (ground: Ground | null, at: { x: number; y: number }) => void
  /** Play the lit war once, read aloud; and report the line being read, for its caption. */
  narrate: boolean
  onCaption: (text: string | null) => void
  onSelect: (realm: RealmFeature | null) => void
}

export default function WorldMap({
  features,
  look,
  selected,
  focus,
  battles,
  allBattles,
  atWar,
  year,
  warId,
  still,
  picked,
  cities,
  spot,
  gains,
  gainsYear,
  provinces,
  holdings,
  snapshot,
  onHover,
  onGroundHover,
  narrate,
  onCaption,
  onSelect,
  findsOn,
  found,
  onFindHover,
  onFindPick,
  onBattleHover,
  onBattlePick,
}: Props) {
  const hostRef = useRef<HTMLDivElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const { width, height } = useSize(hostRef)
  const [transform, setTransform] = useState<ZoomTransform>(zoomIdentity)
  // Pointer handlers read the latest zoom here, so the realm layer needn't rebuild per frame.
  const transformRef = useRef(transform)
  transformRef.current = transform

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

  /** The paths that don't change with zoom: drawn once per snapshot or resize, not per frame. */
  const ground = useMemo(() => {
    if (!path || !look) return undefined
    const [[x0, y0], [x1, y1]] = path.bounds({ type: 'Sphere' })
    return {
      graticule: path(geoGraticule10()) ?? undefined,
      coast: path(look.coast) ?? undefined,
      crisp: path(look.crisp) ?? undefined,
      faint: path(look.faint) ?? undefined,
      // scripts/build-relief.mjs draws the relief over exactly the projected sphere.
      relief: { x: x0, y: y0, width: x1 - x0, height: y1 - y0 },
    }
  }, [path, look])

  const sphere = useMemo(() => path?.({ type: 'Sphere' }) ?? undefined, [path])

  /** Projecting 800 realms is the costliest thing the map does, so it happens once per survey
   *  or resize; zooming only moves the group they sit in. */
  const realmShapes = useMemo(
    () => (features && path ? features.features.map((f) => path(f) ?? undefined) : []),
    [features, path],
  )
  const gainShapes = useMemo(() => (path ? gains.map((g) => path(g) ?? undefined) : []), [gains, path])

  /** Where each shape's label would go: measured once per survey, not on every year. */
  const spots = useMemo(() => {
    if (!path || !features) return []
    return features.features.flatMap((realm) => {
      const room = path.area(realm)
      const [x, y] = path.centroid(realm)
      return !room || Number.isNaN(x) ? [] : [{ realm: realm.properties, x, y, room }]
    })
  }, [path, features])

  /** One label per realm, placed on its largest piece, with its name in the chosen year. */
  const realmLabels = useMemo(() => {
    const biggest = new Map<string, { name: string; x: number; y: number; room: number }>()
    for (const { realm, x, y, room } of spots) {
      const { name } = statusOf(realm, year)
      const seen = biggest.get(name)
      if (!seen || room > seen.room) biggest.set(name, { name, x, y, room })
    }
    return [...biggest.values()]
  }, [spots, year])

  const seaLabels = useMemo(() => {
    if (!projection) return []
    return SEAS.flatMap((sea) => {
      const at = projection([sea.lon, sea.lat])
      return at ? [{ ...sea, x: at[0], y: at[1] }] : []
    })
  }, [projection])

  /** The lit war's battles, in order. */
  const stops = useMemo(() => (warId ? campaign(allBattles, warId) : []), [allBattles, warId])

  /** The capitals near the fighting, named as the campaign atlases name them. */
  const towns = useMemo(
    () => (stops.length ? citiesNear(cities, stops.map((b) => b.at), year) : []),
    [stops, cities, year],
  )

  /** Province outlines cost more to draw than the realms do, and they only change when the
   *  map is resized, so they are kept rather than rebuilt on every zoom. */
  const provinceShapes = useMemo(
    () => (provinces && path ? provinces.features.map((f) => path(f) ?? undefined) : []),
    [provinces, path],
  )

  /** One path per ruler, not one per province: a ruler's provinces share a colour, so
   *  joining their outlines draws the same picture while the browser repaints a hundred
   *  shapes on each zoom instead of two thousand. */
  const provinceFills = useMemo(() => {
    if (snapshot === null || !provinceShapes.length) return null
    const byRuler = new Map<string, { colour: string; d: string[] }>()
    for (const [i, d] of provinceShapes.entries()) {
      const ruler = rulerAt(holdings, snapshot, i)
      if (!ruler || !d) continue
      const land = byRuler.get(ruler[0]) ?? { colour: ruler[1], d: [] }
      land.d.push(d)
      byRuler.set(ruler[0], land)
    }
    return [...byRuler].map(([name, land]) => (
      <path key={name} className="province" fill={land.colour} d={land.d.join(' ')} />
    ))
  }, [provinceShapes, holdings, snapshot])

  const provinceBoxes = useMemo(
    () => (provinces ? provinces.features.map((f) => geoBounds(f)) : []),
    [provinces],
  )

  /** The provinces take no clicks, so the realm under the pointer keeps answering it; this
   *  asks which province lies at the same spot, so the hover card can say who held it. */
  const groundUnder = (clientX: number, clientY: number): Ground | undefined => {
    if (!provinces || snapshot === null || !projection || !svgRef.current) return undefined
    const box = svgRef.current.getBoundingClientRect()
    const transform = transformRef.current
    const spot = projection.invert?.([
      transform.invertX(clientX - box.left),
      transform.invertY(clientY - box.top),
    ])
    if (!spot) return undefined
    for (const [i, f] of provinces.features.entries()) {
      if (!inBounds(provinceBoxes[i], spot) || !geoContains(f, spot)) continue
      const ruler = rulerAt(holdings, snapshot, i)
      return ruler ? { province: f.properties.name, ruler: ruler[0] } : undefined
    }
    return undefined
  }

  const zoomRef = useRef<ZoomBehavior<SVGSVGElement, unknown>>(null)

  useEffect(() => {
    if (!svgRef.current) return
    // A wheel or drag can fire several times a frame; only the last one is worth drawing.
    let frame = 0
    let next = zoomIdentity
    const behaviour = zoom<SVGSVGElement, unknown>()
      .scaleExtent([1, 24])
      .on('zoom', (event) => {
        next = event.transform
        frame ||= requestAnimationFrame(() => {
          frame = 0
          setTransform(next)
        })
      })
    zoomRef.current = behaviour
    const svg = svgRef.current
    select(svg).call(behaviour)
    return () => {
      cancelAnimationFrame(frame)
      select(svg).on('.zoom', null)
    }
  }, [])

  // The realm layer is built once per change of data, not per frame, so its handlers call
  // through here to reach this render's props.
  const live = useRef({ onHover, onSelect, groundUnder })
  useLayoutEffect(() => {
    live.current = { onHover, onSelect, groundUnder }
  })

  const realmLayer = useMemo(
    () =>
      features?.features.map((realm, i) => (
        <path
          key={`${realm.properties.NAME}-${i}`}
          className={`realm${realm === selected ? ' selected' : ''}${
            atWar.has(realm.properties.NAME) ? ' at-war' : ''
          }`}
          fill={fillOf(look, i)}
          d={realmShapes[i]}
          onMouseMove={(e) => {
            const { onHover, groundUnder } = live.current
            onHover(realm, { x: e.clientX, y: e.clientY }, groundUnder(e.clientX, e.clientY)?.ruler)
          }}
          onMouseLeave={() => live.current.onHover(null, { x: 0, y: 0 })}
          onClick={() => live.current.onSelect(realm)}
        />
      )),
    [features, realmShapes, look, selected, atWar],
  )

  // A phone opens on the Old World, not a thin strip; only once, so a resize keeps the pan.
  const opened = useRef(false)
  useEffect(() => {
    const svg = svgRef.current
    const behaviour = zoomRef.current
    if (opened.current || !projection || !path || !svg || !behaviour) return
    opened.current = true
    const x = (lon: number) => projection([lon, 0])?.[0] ?? 0
    const view = openingView(path.bounds({ type: 'Sphere' }), [[x(-24), 0], [x(152), 0]], width, height)
    if (view) select(svg).call(behaviour.transform, zoomIdentity.translate(view.x, view.y).scale(view.k))
  }, [projection, path, width, height])

  // Bring a searched-for realm into view, filling a comfortable part of the screen.
  useEffect(() => {
    const svg = svgRef.current
    const behaviour = zoomRef.current
    if (!focus || !path || !svg || !behaviour || !width || !height) return
    const [[x0, y0], [x1, y1]] = path.bounds(focus)
    const span = Math.max(x1 - x0, 1)
    const rise = Math.max(y1 - y0, 1)
    // The open panel hides part of the map, so centre on what is left (on a phone, nothing is).
    const panel = document.querySelector<HTMLElement>('.panel')?.offsetWidth ?? 0
    const free = panel < width * 0.6 ? width - panel : width
    // Beside the panel the wars list takes the lower corner too, so stay above it.
    const list = panel && free < width ? document.querySelector<HTMLElement>('.wars') : null
    const tall = list ? Math.max(height * 0.4, list.offsetTop) : height
    // A war's battles sit close together. Played, a tight zoom loses the country; read beside
    // the panel, they have to be far enough apart to point at.
    const most = focus.geometry?.type !== 'MultiPoint' ? 12 : panel ? 9 : 3.5
    // A world war is wider than what's left, so the whole map may shrink to fit there.
    const k = Math.max(free / width, Math.min(most, 0.55 * Math.min(free / span, tall / rise)))
    select(svg).call(
      behaviour.transform,
      zoomIdentity
        .translate(free / 2, tall / 2)
        .scale(k)
        .translate(-(x0 + x1) / 2, -(y0 + y1) / 2),
    )
  }, [focus, path, width, height])

  const k = transform.k
  // The whole group is scaled, so divide to keep type the same size on screen.
  const type = (size: number) => size / k
  /** Each breakthrough's icon stands above its place on a stem. A whole era is laid out at
   *  once, so icons already on the map don't shift as later ones appear. */
  const finds = useMemo(
    () =>
      ERAS.flatMap((era) => {
        const own = BREAKTHROUGHS.filter((find) => eraOf(find.year) === era)
        const spots = own.flatMap((find) => (projection?.(find.at) ? [projection(find.at)!] : []))
        const icons = spread(spots.map(([x, y]) => [x * k, y * k - 24]), 28)
        return spots.map((spot, i) => ({ find: own[i], spot, icon: [icons[i][0] / k, icons[i][1] / k] }))
      }),
    [projection, k],
  )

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
            <path
              className="sphere"
              d={sphere}
              onMouseMove={(e) =>
                onGroundHover(groundUnder(e.clientX, e.clientY) ?? null, {
                  x: e.clientX,
                  y: e.clientY,
                })
              }
              onMouseLeave={() => onGroundHover(null, { x: 0, y: 0 })}
            />
            {ground && (
              <g className="underlay">
                <path className="graticule" d={ground.graticule} />
                {/* Shallow water: a soft light band along the coast. */}
                <path className="shelf-wide" d={ground.coast} />
                <path className="shelf-near" d={ground.coast} />
              </g>
            )}
            {realmLayer}

            {/* Keyed by year so the glow plays again each time a survey comes up. */}
            <g className="gains" key={gainsYear}>
              {gains.map((gain, i) => (
                <path key={i} className="gain" d={gainShapes[i]} />
              ))}
            </g>
            {ground && (
              <g className="overlay">
                <image className="relief" href="relief.png" preserveAspectRatio="none" {...ground.relief} />
                <path className="faint" d={ground.faint} />
                <path className="crisp" d={ground.crisp} />
                <path className="coast" d={ground.coast} />
              </g>
            )}

            {/* Up close the provinces are worth seeing one by one; from far out the
                outlines are noise, and one ruler's land should read as one block, the way
                the realms underneath do. The class carries that, so zooming changes one
                attribute instead of two thousand. */}
            {provinceFills && (
              <g className={k > 3 ? 'provinces outlined' : 'provinces'}>{provinceFills}</g>
            )}

            <g className={still ? 'battles quiet' : 'battles'}>
              {battles.map((battle) => {
                const at = projection?.([battle.lon, battle.lat])
                if (!at) return null
                return (
                  <g key={battle.id}>
                    <circle className="battle" cx={at[0]} cy={at[1]} r={type(3.2)} strokeWidth={type(1.1)} />
                    {/* A dot this small is hard to hit, so the target is wider than the mark. */}
                    <circle
                      className="battle-target"
                      cx={at[0]}
                      cy={at[1]}
                      r={type(8)}
                      onMouseMove={(e) => onBattleHover(battle, { x: e.clientX, y: e.clientY })}
                      onMouseLeave={() => onBattleHover(null, { x: 0, y: 0 })}
                      onClick={() => onBattlePick(battle)}
                    />
                  </g>
                )
              })}
            </g>

            {stops.length > 0 && warId && projection && (
              <Replay
                key={`${warId}|${narrate}|${still}`}
                stops={stops}
                war={warId}
                towns={towns}
                projection={projection}
                size={type(20)}
                narrate={narrate}
                onCaption={onCaption}
                still={still}
                picked={picked}
                onPoint={(id, at) => onBattleHover(allBattles.find((b) => b.id === id) ?? null, at)}
                onPick={(id) => onBattlePick(allBattles.find((b) => b.id === id)!)}
              />
            )}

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

            {spot && projection && (
              <g className="pin" transform={`translate(${projection([spot.lon, spot.lat])}) scale(${1 / k})`}>
                <circle r={4.5} />
                <text x={9} y={4}>{spot.name}</text>
              </g>
            )}

            {/* All are drawn, and only those reached are shown, so they can fade both ways. */}
            <g className="finds">
              {finds.map(({ find, spot, icon }) => (
                <g
                  key={find.name}
                  className={`find${findsOn && reached(find, year) ? ' on' : ''}${find === found ? ' lit' : ''}`}
                  role="button"
                  tabIndex={0}
                  aria-label={`${find.name}, ${find.year}, ${find.place}`}
                  onMouseMove={(e) => onFindHover(find, { x: e.clientX, y: e.clientY })}
                  onMouseLeave={() => onFindHover(null, { x: 0, y: 0 })}
                  onClick={() => onFindPick(find)}
                  onKeyDown={(e) => e.key === 'Enter' && onFindPick(find)}
                >
                  <line x1={spot[0]} y1={spot[1]} x2={icon[0]} y2={icon[1]} strokeWidth={type(1.2)} />
                  <circle className="spot" cx={spot[0]} cy={spot[1]} r={type(2.2)} />
                  <circle cx={icon[0]} cy={icon[1]} r={type(13)} strokeWidth={type(1.4)} />
                  <svg
                    x={icon[0] - type(8.5)}
                    y={icon[1] - type(8.5)}
                    width={type(17)}
                    height={type(17)}
                    viewBox="0 0 24 24"
                  >
                    <path d={find.icon} />
                  </svg>
                </g>
              ))}
            </g>
          </g>
        )}
        <defs>
          <filter id="grain" x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch" />
            <feColorMatrix values="0 0 0 0 0.93  0 0 0 0 0.87  0 0 0 0 0.75  0 0 0 0.09 0" />
          </filter>
          <radialGradient id="rim" cx="50%" cy="50%" r="75%">
            <stop offset="55%" stopColor="#000" stopOpacity="0" />
            <stop offset="100%" stopColor="#000" stopOpacity="0.55" />
          </radialGradient>
        </defs>
        {/* Paper grain and a darkened rim, fixed to the screen so zooming never redraws them. */}
        <rect className="overlay" width={width} height={height} filter="url(#grain)" />
        <rect className="overlay" width={width} height={height} fill="url(#rim)" />
      </svg>
    </div>
  )
}
