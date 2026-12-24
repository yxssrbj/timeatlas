import { geoArea } from 'd3-geo'
import type { MultiLineString, Position } from 'geojson'
import type { RealmFeatures } from './borders'

/** How a snapshot is drawn: which lines are coast, which are borders and how heavy, and
 *  the hue each realm is filled with. */
export type Look = {
  coast: MultiLineString
  /** Borders that touch a large realm: the frontiers worth reading from far out. */
  crisp: MultiLineString
  /** Borders between two small realms, such as neighbouring peoples: there but quiet. */
  faint: MultiLineString
  /** Index into the hue tokens per feature, or -1 for unclaimed land. */
  hue: number[]
}

/** The map's fill for the i-th feature, which the detail panel's header shares. */
export const fillOf = (look: Pick<Look, 'hue'> | undefined, i: number): string =>
  look && look.hue[i] >= 0 ? `var(--hue-${look.hue[i] + 1})` : 'var(--unclaimed)'

/** The ages the map is dressed for, by the year each starts. Names and years are our own
 *  choice of common labels, not data. The colours are in theme.css, under the same ids. */
export const ERAS = [
  { id: 'sail', name: 'Age of sail', from: 1500 },
  { id: 'light', name: 'Enlightenment', from: 1700 },
  { id: 'steam', name: 'Age of steam', from: 1800 },
  { id: 'electric', name: 'Age of electricity', from: 1880 },
  { id: 'space', name: 'Space and computers', from: 1945 },
]
export const eraOf = (year: number) => ERAS.filter((era) => era.from <= year).at(-1) ?? ERAS[0]

export const HUES = 10
/** Steradians, about 160,000 km²: a realm this big has a frontier, not a tribal edge. */
const BIG = 0.004
/** Degrees. The source's realms rarely share an exact edge: they leave hairline gaps and
 *  overlaps, so "touching" means coming within a cell or so (about 15 km) of each other. */
const CELL = 0.15
const UNCLAIMED = 'Unclaimed'

const cellOf = ([lon, lat]: Position) =>
  (Math.floor((lat + 90) / CELL) + 1) * 4000 + Math.floor((lon + 180) / CELL) + 1

function rings(f: RealmFeatures['features'][number]): Position[][] {
  const g = f.geometry
  if (!g) return []
  if (g.type === 'Polygon') return g.coordinates
  if (g.type === 'MultiPolygon') return g.coordinates.flat()
  return []
}

export function lookOf(fc: RealmFeatures): Look {
  const name = fc.features.map((f) => f.properties.NAME)
  const area = new Map<string, number>()
  fc.features.forEach((f, i) => area.set(name[i], (area.get(name[i]) ?? 0) + (f.geometry ? geoArea(f) : 0)))

  // Which realms have a vertex in each cell.
  const occupied = new Map<number, Set<number>>()
  fc.features.forEach((f, i) => {
    for (const ring of rings(f))
      for (const p of ring) {
        const c = cellOf(p)
        let here = occupied.get(c)
        if (!here) occupied.set(c, (here = new Set()))
        here.add(i)
      }
  })
  /** Another realm within a cell of this point, if any. */
  const nearby = (p: Position, i: number): number | undefined => {
    const c = cellOf(p)
    for (const dy of [-4000, 0, 4000])
      for (const dx of [-1, 0, 1])
        for (const j of occupied.get(c + dy + dx) ?? []) if (name[j] !== name[i]) return j
  }

  const coast: Position[][] = []
  const crisp: Position[][] = []
  const faint: Position[][] = []
  const touching = new Map<string, Set<string>>()
  fc.features.forEach((_, i) => {
    for (const ring of rings(fc.features[i])) {
      let run: Position[] = []
      let into: Position[][] | undefined
      const flush = () => {
        if (into && run.length > 1) into.push(run)
        run = []
      }
      for (const p of ring) {
        const j = nearby(p, i)
        if (j !== undefined) {
          if (!touching.has(name[i])) touching.set(name[i], new Set())
          touching.get(name[i])!.add(name[j])
        }
        const kind =
          j === undefined
            ? coast
            : (area.get(name[i]) ?? 0) > BIG || (area.get(name[j]) ?? 0) > BIG
              ? crisp
              : faint
        if (kind !== into) {
          // The segment between two kinds of point goes with the run it ends, so lines meet.
          if (run.length) run.push(p)
          flush()
          into = kind
        }
        run.push(p)
      }
      flush()
    }
  })

  // Largest realms choose first, so the colours that matter most are the stable ones.
  const hueOf = new Map<string, number>()
  for (const n of [...area.keys()].sort((a, b) => area.get(b)! - area.get(a)!)) {
    if (n === UNCLAIMED) continue
    let h = 0
    for (const ch of n) h = (h * 31 + ch.charCodeAt(0)) | 0
    const taken = new Set([...(touching.get(n) ?? [])].map((m) => hueOf.get(m)))
    let pick = Math.abs(h) % HUES
    for (let tries = 0; tries < HUES && taken.has(pick); tries++) pick = (pick + 1) % HUES
    hueOf.set(n, pick)
  }

  const lines = (coordinates: Position[][]): MultiLineString => ({ type: 'MultiLineString', coordinates })
  return {
    coast: lines(coast),
    crisp: lines(crisp),
    faint: lines(faint),
    hue: name.map((n) => hueOf.get(n) ?? -1),
  }
}
