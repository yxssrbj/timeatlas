import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { geoBounds, geoContains, geoNaturalEarth1, geoPath } from 'd3-geo'
import { select } from 'd3-selection'
import { zoom, zoomIdentity, type ZoomBehavior, type ZoomTransform } from 'd3-zoom'
import type { Feature, Geometry } from 'geojson'
import type { Realm, RealmFeatures } from './borders'
import type { Battle } from './conflicts'
import { SEAS } from './seas'
import Replay from './Replay.tsx'
import { campaign, openingView } from './theatre.ts'
import { citiesNear, type City } from './cities.ts'
import { BREAKTHROUGHS, reached, spread, type Breakthrough } from './breakthroughs.ts'
import { eraOf, ERAS } from './look.ts'
import { boxOf, fitOf, halves, polygonsOf, realmAt, roomFor, type Drawn } from './survey.ts'
import type { ProvinceShape } from './BaseMap.tsx'

// deck.gl is most of the page's weight; loaded on its own, the rest of the page needn't wait.
const BaseMap = lazy(() => import('./BaseMap.tsx'))
import { statusOf } from './status.ts'
import { inBounds, rulerAt, toneAcross, type Holdings, type ProvinceFeatures } from './provinces.ts'
import { usePalette } from './palette.ts'

export type RealmFeature = Feature<Geometry, Realm>
export type Ground = { province: string; ruler: string }

// Loose letter spacing, in ems, sets countries apart from provinces without bulk.
const REALM_SPACING = 0.07
// The smallest a country's name shrinks to fit inside it, in screen px.
const NAME_LEAST = 9.5
// From one line of a two-line name to the next, in ems.
const LEAD = 1.05
// Provinces are many and small, so each needs more room on screen before it gets a name.
const PROVINCE_ROOM = 2500

/** Canvas font prefixes matching each label's CSS, so measured widths match drawn ones. */
type Variant = 'small-caps' | 'italic' | 'italic 600'
const measured = new Map<string, { w: number; up: number; down: number; caps: number }>()
let ruler: CanvasRenderingContext2D | null = null
/** A label's box on screen around its baseline. Measured, because small caps and letter
 *  spacing make any per-letter guess too narrow, and text sits above its baseline, not on it. Lines are split by
 *  a newline, and the baseline is the first one's. */
function labelBox(text: string, font: number, spacing: number, variant: Variant): { w: number; up: number; down: number; caps: number } {
  const lines = text.split('\n')
  if (lines.length > 1) {
    const [first, ...rest] = lines.map((line) => labelBox(line, font, spacing, variant))
    return { ...first, w: Math.max(first.w, ...rest.map((r) => r.w)), down: first.down + rest.length * LEAD * font }
  }
  const key = `${variant}|${text}`
  let m = measured.get(key)
  if (m === undefined) {
    ruler ??= document.createElement('canvas').getContext('2d')
    if (!ruler) throw new Error('No 2D canvas to measure map labels with')
    ruler.font = `${variant} 100px ${getComputedStyle(document.body).fontFamily}`
    const t = ruler.measureText(text)
    m = { w: t.width / 100, up: t.fontBoundingBoxAscent / 100, down: t.fontBoundingBoxDescent / 100, caps: t.actualBoundingBoxAscent / 100 }
    measured.set(key, m)
  }
  return { w: m.w * font + spacing * text.length, up: m.up * font, down: m.down * font, caps: m.caps * font }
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
  /** The survey's shapes, coast, borders by weight and hues, prepared off the main thread. */
  drawn: Drawn | undefined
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
  /** The survey year, so the land it took (in `drawn`) glows once when it comes up. */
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
  drawn,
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

  /** The survey's paths are in a fixed unit space; this one transform fits them to the screen,
   *  so neither a new survey nor a resize projects anything on the main thread. */
  const fit = useMemo(() => fitOf(width, height), [width, height])
  const fitted = `translate(${fit.x},${fit.y}) scale(${fit.k})`

  /** Each realm and how much room it has, on this screen. */
  const spots = useMemo(() => {
    if (!drawn || !features) return []
    return drawn.spots.map(({ i, room }) => ({
      i,
      realm: features.features[i].properties,
      room: room * fit.k * fit.k,
    }))
  }, [drawn, features, fit])

  /** One label per realm, on its largest piece, with its name in the chosen year. */
  const realmLabels = useMemo(() => {
    const biggest = new Map<string, { i: number; name: string; room: number }>()
    for (const { i, realm, room } of spots) {
      const { name } = statusOf(realm, year)
      const seen = biggest.get(name)
      if (!seen || room > seen.room) biggest.set(name, { i, name, room })
    }
    return [...biggest.values()].sort((a, b) => b.room - a.room)
  }, [spots, year])

  /** Where each name fits largest inside its country, found once per name and survey. Zooming
   *  never changes the spot, only whether the type is small enough for it yet. */
  const nameSpots = useMemo(() => new Map<string, ReturnType<typeof roomFor>>(), [drawn])
  const pieces = useMemo(() => {
    const byRealm = new Map<number, Drawn['shapes']>()
    for (const shape of drawn?.shapes ?? []) byRealm.set(shape.i, [...(byRealm.get(shape.i) ?? []), shape])
    return byRealm
  }, [drawn])
  /** Whether any of a realm is in view, so names off screen aren't worked out until needed. */
  const inView = (i: number) => {
    const [left, top] = [(transform.invertX(0) - fit.x) / fit.k, (transform.invertY(0) - fit.y) / fit.k]
    const [right, bottom] = [(transform.invertX(width) - fit.x) / fit.k, (transform.invertY(height) - fit.y) / fit.k]
    return (pieces.get(i) ?? []).some((shape) => {
      const box = boxOf(shape)
      return box[0] < right && box[2] > left && box[1] < bottom && box[3] > top
    })
  }
  const nameSpot = (i: number, name: string) => {
    const key = `${i}|${name}`
    if (!nameSpots.has(key)) {
      // At size 1: the letters plus a sliver of air on every side.
      const { w, caps } = labelBox(name, 1, REALM_SPACING, 'small-caps')
      const letters = caps + (name.split('\n').length - 1) * LEAD
      const [wide, tall] = [w + 0.2, letters + 0.3]
      const box = roomFor(pieces.get(i) ?? [], wide / tall)
      nameSpots.set(key, box && { x: box.x, y: box.y + ((caps - letters / 2) * box.size) / tall, size: box.size / tall })
    }
    return nameSpots.get(key)
  }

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

  /** Provinces as unit-space polygons for the GPU, projected once per load (about 15ms). */
  const provinceRings = useMemo(() => (provinces ? provinces.features.map((f) => polygonsOf(f)) : []), [provinces])
  /** Where each province's name would go; names don't change by year, so this runs once per load. */
  const provinceSpots = useMemo(() => {
    if (!provinces || !path) return []
    return provinces.features.flatMap((f, i) => {
      // Chronas names one shape with its "XXX" placeholder; it has no name to show.
      if (f.properties.name === 'XXX') return []
      const room = path.area(f)
      const [x, y] = path.centroid(f)
      return !room || Number.isNaN(x) ? [] : [{ i, name: f.properties.name, x, y, room }]
    })
  }, [provinces, path])
  const palette = usePalette()
  /** Provinces as flat pieces, for the same cheap point test the realms use. */
  const provincePieces = useMemo(() => provinceRings.flatMap((polygons, i) => polygons.map((rings) => ({ i, rings }))), [provinceRings])
  /** The realm under each province label's fixed spot. Country labels sample spots that move
   *  with zoom, so those aren't kept. */
  const under = useMemo(() => new Map<number, number>(), [drawn])
  /** What a label sees at one spot: the province's colour over the realm below, darkened by the
   *  paper's rim. A province label passes its own province, skipping that lookup. */
  const groundAt = (x: number, y: number, known?: number) => {
    // The paper's rim (theme.css .paper): black up to 55%, from 55% to 100% of an ellipse 75% of the screen.
    const d = Math.hypot((transform.applyX(x) - width / 2) / (0.75 * width), (transform.applyY(y) - height / 2) / (0.75 * height))
    const shade = 0.55 * Math.min(1, Math.max(0, (d - 0.55) / 0.45))
    const unit = [(x - fit.x) / fit.k, (y - fit.y) / fit.k]
    let realm = known === undefined ? undefined : under.get(known)
    if (realm === undefined) {
      realm = drawn ? realmAt(drawn.shapes, unit) : -1
      if (known !== undefined) under.set(known, realm)
    }
    const province = known ?? realmAt(provincePieces, unit)
    const hue = realm >= 0 ? drawn?.hue[realm] ?? -1 : -1
    const ground = palette?.rgba[hue >= 0 ? `hue-${hue + 1}` : 'unclaimed'].slice(0, 3)
    const colour = snapshot === null || province < 0 ? undefined : rulerAt(holdings, snapshot, province)?.[1]
    return { colour, ground, shade }
  }
  /** Each province in its ruler's colour for the surveyed year. */
  const provinceShapes = useMemo((): ProvinceShape[] | undefined => {
    if (snapshot === null || !provinceRings.length) return undefined
    return provinceRings.flatMap((polygons, i) => {
      const ruler = rulerAt(holdings, snapshot, i)
      return ruler ? polygons.map((rings) => ({ rings, colour: ruler[1] })) : []
    })
  }, [provinceRings, holdings, snapshot])

  const provinceBoxes = useMemo(
    () => (provinces ? provinces.features.map((f) => geoBounds(f)) : []),
    [provinces],
  )

  /** The provinces take no clicks, so the realm under the pointer keeps answering it; this
   *  asks which province lies at the same spot, so the hover card can say who held it. */
  const groundUnder = (clientX: number, clientY: number): Ground | undefined => {
    if (!provinces || snapshot === null || !projection || !hostRef.current) return undefined
    const box = hostRef.current.getBoundingClientRect()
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

  const zoomRef = useRef<ZoomBehavior<HTMLDivElement, unknown>>(null)

  useEffect(() => {
    if (!hostRef.current) return
    // A wheel or drag can fire several times a frame; only the last one is worth drawing.
    let frame = 0
    let next = zoomIdentity
    const behaviour = zoom<HTMLDivElement, unknown>()
      .scaleExtent([1, 24])
      .on('zoom', (event) => {
        next = event.transform
        frame ||= requestAnimationFrame(() => {
          frame = 0
          setTransform(next)
        })
      })
    zoomRef.current = behaviour
    const host = hostRef.current
    select(host).call(behaviour)
    return () => {
      cancelAnimationFrame(frame)
      select(host).on('.zoom', null)
    }
  }, [])

  // The GPU layer is set up once, so its handlers call through here to reach this render's props.
  const live = useRef({ onHover, onSelect, onGroundHover, groundUnder })
  useLayoutEffect(() => {
    live.current = { onHover, onSelect, onGroundHover, groundUnder }
  })

  const atWarIndex = useMemo(
    () => new Set(features ? features.features.flatMap((f, i) => (atWar.has(f.properties.NAME) ? [i] : [])) : []),
    [features, atWar],
  )

  // A phone opens on the Old World, not a thin strip; only once, so a resize keeps the pan.
  const opened = useRef(false)
  useEffect(() => {
    const svg = hostRef.current
    const behaviour = zoomRef.current
    if (opened.current || !projection || !path || !svg || !behaviour) return
    opened.current = true
    const x = (lon: number) => projection([lon, 0])?.[0] ?? 0
    const view = openingView(path.bounds({ type: 'Sphere' }), [[x(-24), 0], [x(152), 0]], width, height)
    if (view) select(svg).call(behaviour.transform, zoomIdentity.translate(view.x, view.y).scale(view.k))
  }, [projection, path, width, height])

  // Bring a searched-for realm into view, filling a comfortable part of the screen.
  useEffect(() => {
    const svg = hostRef.current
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
      kind: 'sea' | 'realm' | 'province'
      tone?: string
      x: number
      y: number
      font: number
      spacing: number
      text: string
    }[] = []

    const fits = (x: number, y: number, font: number, text: string, spacing: number, variant: Variant) => {
      const { w, up, down } = labelBox(text, font, spacing, variant)
      const sx = transform.applyX(x)
      const sy = transform.applyY(y)
      const box = [sx - w / 2, sy - up, sx + w / 2, sy + down]
      if (box[0] < 4 || box[2] > width - 4 || box[1] < 4 || box[3] > height - 4) return false
      if (taken.some((t) => box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1]))
        return false
      taken.push(box)
      return true
    }

    for (const sea of seaLabels.filter((s) => s.rank <= seaDepth).sort((a, b) => a.rank - b.rank)) {
      const font = sea.rank === 1 ? 13 : 10.5
      const spacing = sea.rank === 1 ? 2.2 : 1.2
      if (fits(sea.x, sea.y, font, sea.name, spacing, 'italic'))
        out.push({
          key: `sea-${sea.name}`,
          kind: 'sea',
          x: sea.x,
          y: sea.y,
          font: type(font),
          spacing: type(spacing),
          text: sea.name,
        })
    }

    for (const label of realmLabels) {
      const wanted = Math.min(15, 11 + (k - 1) * 1.6)
      const split = halves(label.name, (line) => labelBox(line, 1, REALM_SPACING, 'small-caps').w)
      // One line when it fits at full size, otherwise whichever way leaves the bigger letters.
      let text = '', size = 0, spot: ReturnType<typeof nameSpot>
      for (const way of split ? [label.name, split.join('\n')] : [label.name]) {
        if (size === wanted) break
        const { w, caps } = labelBox(way, NAME_LEAST, REALM_SPACING * NAME_LEAST, 'small-caps')
        // Too little land for the name in any shape, so skip the search for a spot.
        if (w * caps * way.split('\n').length > label.room * k * k || !inView(label.i)) continue
        const at = nameSpot(label.i, way)
        const room = Math.min(wanted, at ? at.size * fit.k * k : 0)
        if (room > size) [text, size, spot] = [way, room, at]
      }
      // A name that would spill over its borders waits until there is room for it.
      if (!spot || size < NAME_LEAST) continue
      const [x, y] = [fit.x + fit.k * spot.x, fit.y + fit.k * spot.y]
      const spacing = size * REALM_SPACING
      if (fits(x, y, size, text, spacing, 'small-caps')) {
        // A long name crosses several grounds, so sample five spots along its middle.
        const { w, up } = labelBox(text, size, spacing, 'small-caps')
        const spots = [-0.4, -0.2, 0, 0.2, 0.4].map((f) => groundAt(x + (f * w) / k, y + ((text.split('\n').length - 1) * LEAD * size) / 2 / k - up / 3 / k))
        out.push({
          key: `realm-${label.name}`,
          kind: 'realm',
          tone: toneAcross(spots),
          x,
          y,
          font: type(size),
          spacing: type(spacing),
          text,
        })
      }
    }

    // Placed last, so a province name never pushes out a country's.
    for (const spot of provinceSpots
      .filter((p) => p.room * k * k > PROVINCE_ROOM)
      .sort((a, b) => b.room - a.room)) {
      // Names grow with the province on screen, 11px to 18px, as in a printed atlas.
      const size = Math.min(18, Math.max(11, 11 + (Math.sqrt(spot.room) * k - 100) / 40))
      if (fits(spot.x, spot.y, size, spot.name, 0.3, 'italic 600'))
        out.push({
          key: `province-${spot.name}-${spot.x}`,
          kind: 'province',
          tone: toneAcross([groundAt(spot.x, spot.y, spot.i)]),
          x: spot.x,
          y: spot.y,
          font: type(size),
          spacing: type(0.3),
          text: spot.name,
        })
    }

    return out
  }, [seaLabels, realmLabels, nameSpots, provinceSpots, palette, holdings, snapshot, drawn, fit, under, provincePieces, transform, width, height, k, seaDepth])

  return (
    <div ref={hostRef} className="map-host" data-survey={gainsYear} style={{ position: 'absolute', inset: 0 }}>
      <Suspense fallback={null}>
        <BaseMap
          drawn={drawn}
          width={width}
          height={height}
          fit={fit}
          transform={transform}
          selected={selected && features ? features.features.indexOf(selected) : -1}
          atWar={atWarIndex}
          provinces={provinceShapes}
          palette={palette}
          onRealm={(i, at) => {
            const { onHover, onGroundHover, groundUnder } = live.current
            if (i !== null && features) return onHover(features.features[i], at, groundUnder(at.x, at.y)?.ruler)
            onHover(null, at)
            onGroundHover(groundUnder(at.x, at.y) ?? null, at)
          }}
          onPick={(i) => features && live.current.onSelect(features.features[i])}
        />
      </Suspense>
      {/* Paper grain and rim tint the map, not the marks: over text they read as blur. */}
      <div className="paper" />
      {/* What changes on a plain year step (labels, battles, glows) sits in its own layer, so
          Safari repaints that and not the coast and borders below it. */}
      <svg className="map live" width={width} height={height}>
        {path && (
          <g transform={transform.toString()}>
            {/* Keyed by year so the glow plays again each time a survey comes up. */}
            <g className="gains" key={gainsYear} transform={fitted}>
              {drawn?.gains.map((d, i) => <path key={i} className="gain" d={d} />)}
            </g>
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
                  className={label.tone ? `${label.kind}-label ${label.tone}` : `${label.kind}-label`}
                  x={label.x}
                  y={label.y}
                  fontSize={label.font}
                  letterSpacing={label.spacing}
                  strokeWidth={label.kind === 'sea' ? undefined : type(2.4)}
                >
                  {label.text.includes('\n')
                    ? label.text.split('\n').map((line, n) => (
                        <tspan key={n} x={label.x} dy={n && label.font * LEAD}>{line}</tspan>
                      ))
                    : label.text}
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
      </svg>
      {/* Paper grain and rim. Inside the SVG, Safari re-ran the grain's noise filter over the
          whole screen on every repaint; as a CSS background it is drawn once and kept. */}
    </div>
  )
}
