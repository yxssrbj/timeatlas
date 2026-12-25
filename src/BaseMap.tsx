import { useEffect, useMemo, useRef, useState } from 'react'
import { Deck, OrthographicView, type PickingInfo } from '@deck.gl/core'
import { BitmapLayer, PathLayer, SolidPolygonLayer } from '@deck.gl/layers'
import { geoGraticule10 } from 'd3-geo'
import type { ZoomTransform } from 'd3-zoom'
import { ringsOf, type Drawn, type DrawnProvinces } from './survey.ts'
import { rgbaOf, type Palette, type RGBA } from './palette.ts'

type Shape = Drawn['shapes'][number]
/** A set of provinces and its colours for one map year; the set not shown stays on the GPU. */
export type ProvinceLayer = { id: string; shown: boolean; year: number; drawn: DrawnProvinces; colourOf: (i: number) => string | undefined }
const CLEAR: RGBA = [0, 0, 0, 0]
const OUTLINE: RGBA = [0x0d, 0x0b, 0x07, 0x99]

const alpha = ([r, g, b]: RGBA, a: number): RGBA => [r, g, b, Math.round(a * 255)]

/** A soft halo built from a few widening translucent strokes: the GPU has no drop-shadow. */
const HALO = [16, 10, 5]

type Props = {
  drawn: Drawn | undefined
  width: number
  height: number
  fit: { k: number; x: number; y: number }
  transform: ZoomTransform
  selected: number
  atWar: Set<number>
  provinces: ProvinceLayer[] | undefined
  palette: Palette | undefined
  onRealm: (i: number | null, at: { x: number; y: number }) => void
  onPick: (i: number) => void
}

/** The map's base, drawn by the GPU: sea, shallow water, realms, relief, coast and borders,
 *  provinces. In SVG, Safari repainted every point of these on each change; here a new survey
 *  or zoom costs the GPU a millisecond or two. What changes per year step stays in SVG above. */
export default function BaseMap({ drawn, width, height, fit, transform, selected, atWar, provinces, palette, onRealm, onPick }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const deckRef = useRef<Deck<OrthographicView> | null>(null)
  const [hovered, setHovered] = useState(-1)
  const live = useRef({ onRealm, onPick })
  live.current = { onRealm, onPick }

  useEffect(() => {
    const deck = new Deck<OrthographicView>({
      canvas: canvasRef.current!,
      views: new OrthographicView({ flipY: true }),
      controller: false,
      useDevicePixels: true,
      getCursor: () => 'inherit',
      onHover: (info: PickingInfo<Shape>, event) => {
        // deck.gl reports leaving the canvas a frame late. If the pointer left for a mark in the
        // SVG layer above, that mark has already shown its own card; clearing it now would hide it.
        const to = (event?.srcEvent as PointerEvent | undefined)?.relatedTarget as Element | null
        if (event?.type === 'pointerleave' && to?.closest('.map.live')) return
        const i = info.object?.i ?? -1
        setHovered(i)
        const box = canvasRef.current!.getBoundingClientRect()
        live.current.onRealm(i < 0 ? null : i, { x: info.x + box.left, y: info.y + box.top })
      },
      onClick: (info: PickingInfo<Shape>) => {
        if (info.object) live.current.onPick(info.object.i)
      },
    })
    deckRef.current = deck
    return () => {
      deck.finalize()
      deckRef.current = null
    }
  }, [])

  const sphere = useMemo(() => ringsOf({ type: 'Sphere' }), [])
  const graticule = useMemo(() => ringsOf(geoGraticule10()), [])
  // scripts/build-relief.mjs draws the relief over exactly the projected sphere.
  const reliefBounds = useMemo(() => {
    const xs = sphere.flat().map((p) => p[0])
    const ys = sphere.flat().map((p) => p[1])
    return [Math.min(...xs), Math.max(...ys), Math.max(...xs), Math.min(...ys)] as [number, number, number, number]
  }, [sphere])

  const marked = useMemo(
    () => (drawn ? drawn.shapes.filter((s) => s.i === selected || atWar.has(s.i)).flatMap((s) => s.rings.map((ring) => ({ i: s.i, ring: [...ring, ring[0]] }))) : []),
    [drawn, selected, atWar],
  )
  // Reading a colour asks the browser, so each is read once.
  const read = useRef(new Map<string, RGBA>()).current
  const washOf = (colour: string | undefined): RGBA => {
    if (!colour) return CLEAR
    if (!read.has(colour)) read.set(colour, alpha(rgbaOf(colour), 0.55))
    return read.get(colour)!
  }

  // Zoom is one view change: the GPU redraws from the shapes it already holds.
  useEffect(() => {
    if (!deckRef.current || !width || !height) return
    deckRef.current.setProps({
      width,
      height,
      viewState: {
        target: [((width / 2 - transform.x) / transform.k - fit.x) / fit.k, ((height / 2 - transform.y) / transform.k - fit.y) / fit.k, 0],
        zoom: Math.log2(transform.k * fit.k),
      },
    })
  }, [transform, fit, width, height])

  const outlined = transform.k > 3
  useEffect(() => {
    const deck = deckRef.current
    if (!deck || !palette || !drawn) return
    const c = palette.rgba
    const fill = (i: number) => {
      const h = drawn.hue[i]
      // Hovered and chosen realms fade a little, as .realm:hover and .realm.selected did.
      return alpha(h >= 0 ? c[`hue-${h + 1}`] : c.unclaimed, i === hovered ? 0.65 : i === selected ? 0.95 : 1)
    }
    const lines = (id: string, data: number[][][], colour: RGBA, width: number) =>
      new PathLayer<number[][]>({ id, data, getPath: (d) => d as never, getColor: colour, getWidth: width, widthUnits: 'pixels', jointRounded: true, capRounded: true })
    const glow = (i: number): RGBA => (i === selected ? [0xec, 0xdf, 0xc4, 0x55] : [0xd4, 0x47, 0x3c, 0x66])
    deck.setProps({
      layers: [
        new SolidPolygonLayer<number[][]>({ id: 'sea', data: [sphere[0]], getPolygon: (d) => d as never, getFillColor: c.sea }),
        lines('graticule', graticule, [0xb9, 0xc7, 0xcf, 15], 0.5),
        // Shallow water: a soft light band along the coast.
        lines('shelf-wide', drawn.lines.coast, alpha(c.shelf, 0.18), 11),
        lines('shelf-near', drawn.lines.coast, alpha(c.shelf, 0.35), 4),
        new SolidPolygonLayer<Shape>({
          id: 'realms',
          data: drawn.shapes,
          getPolygon: (d) => d.rings as never,
          getFillColor: (d) => fill(d.i),
          updateTriggers: { getFillColor: [palette, hovered, selected] },
          pickable: true,
        }),
        ...HALO.map(
          (width, n) =>
            new PathLayer<(typeof marked)[number]>({
              id: `halo-${n}`,
              data: marked,
              getPath: (d) => d.ring as never,
              getColor: (d) => { const [r, g, b, a] = glow(d.i); return [r, g, b, Math.round(a / HALO.length)] },
              getWidth: width,
              widthUnits: 'pixels',
              jointRounded: true,
              updateTriggers: { getColor: [selected] },
            }),
        ),
        new PathLayer<(typeof marked)[number]>({
          id: 'outlines',
          data: marked,
          getPath: (d) => d.ring as never,
          // The chosen realm in ink; a realm at war in red heat, as .realm.selected / .at-war did.
          getColor: (d) => (d.i === selected ? c.ink : [0xe0, 0x57, 0x4a, 230]),
          getWidth: (d) => (d.i === selected ? 2.2 : 1.6),
          widthUnits: 'pixels',
          jointRounded: true,
          updateTriggers: { getColor: [selected, palette], getWidth: [selected] },
        }),
        new BitmapLayer({ id: 'relief', image: 'relief.png', bounds: reliefBounds, opacity: palette.relief }),
        lines('faint', drawn.lines.faint, alpha(c.line, 0.4), 0.4),
        lines('crisp', drawn.lines.crisp, alpha(c.line, 0.85), 1),
        lines('coast', drawn.lines.coast, alpha(c.coast, palette.coastO), 0.7),
        ...(provinces ?? []).flatMap(({ id, shown, year, drawn: { pieces, edges }, colourOf }) => [
          new SolidPolygonLayer<(typeof pieces)[number]>({
            id: `provinces-${id}`,
            data: pieces,
            visible: shown,
            getPolygon: (d) => d.rings as never,
            getFillColor: (d) => washOf(colourOf(d.i)),
            updateTriggers: { getFillColor: [year] },
          }),
          // Up close the provinces are worth seeing one by one; from far out the outlines are noise.
          new PathLayer<(typeof edges)[number]>({
            id: `province-edges-${id}`,
            data: edges,
            visible: shown && outlined,
            getPath: (d) => d.ring as never,
            getColor: (d) => (colourOf(d.i) ? OUTLINE : CLEAR),
            getWidth: 0.4,
            widthUnits: 'pixels',
            jointRounded: true,
            capRounded: true,
            updateTriggers: { getColor: [year] },
          }),
        ]),
      ],
    })
  }, [drawn, palette, hovered, selected, marked, provinces, outlined, sphere, graticule, reliefBounds])

  return (
    <>
      <canvas ref={canvasRef} style={{ position: 'absolute', inset: 0, width, height }} />
    </>
  )
}
