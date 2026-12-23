import { km2 } from './reach.ts'

export type Transfer = {
  year: number
  /** Numbers of the places involved; null where no state held the land, or none was named. */
  to: number | null
  from: number | null
  land: number | null
  km2: number | null
  /** The land became independent. */
  free?: true
  /** Only part of `land` changed hands. */
  part?: true
}

/** Every recorded change of who held a piece of land since 1816 (scripts/build-transfers.mjs). */
export type Transfers = {
  /** What each place was called: [name, until year] in order, the last without a year. */
  called: Record<number, [name: string, until?: number][]>
  /** Which places a name on our maps stands for, some only from a given year on. */
  names: Record<string, [code: number, from?: number][]>
  rows: Transfer[]
}

/** The first year the list covers. */
export const LISTED = 1816
/** A map can show land a treaty only settled later: 1945's has Finland's losses of 1947. */
export const SETTLED = 2 // years

let transfers: Promise<Transfers> | undefined
export const loadTransfers = (): Promise<Transfers> =>
  (transfers ??= fetch('transfers.json').then((r) => {
    if (!r.ok) throw new Error(`transfers.json: ${r.status}`)
    return r.json()
  }))

/** The places the first of these names that the list knows stands for. */
export function codesOf({ names }: Transfers, called: string[], year: number): number[] {
  for (const name of called) {
    const codes = (names[name] ?? []).filter(([, from = 0]) => year >= from).map(([code]) => code)
    if (codes.length) return codes
  }
  return []
}

/** Whether any of `now` got land from any of `was`, or `was` itself, in these years. */
export const handedOver = ({ rows }: Transfers, was: number[], now: number[], after: number, upTo: number): boolean => {
  const among = (codes: number[], code: number | null) => code !== null && codes.includes(code)
  return rows.some(
    (r) =>
      r.year >= after &&
      r.year <= upTo &&
      (among(now, r.to) || among(now, r.land)) &&
      (among(was, r.from) || among(was, r.land)),
  )
}

export type Told = { year: number; sign: '+' | '−' | ''; km2: number | null; text: string }

/** What a place won, lost or went through after one year and up to another, oldest first. */
export function transfersOf({ called, rows }: Transfers, codes: number[], after: number, upTo: number): Told[] {
  const mine = (code: number | null) => code !== null && codes.includes(code)
  return rows.flatMap((r): Told[] => {
    if (r.year <= after || r.year > upTo) return []
    const say = (code: number) => called[code].find(([, until]) => until === undefined || r.year < until)![0]
    const from = r.from === null ? undefined : say(r.from)
    // The land is only worth naming when it isn't simply part of either side.
    const apart = r.land !== null && r.land !== r.to && r.land !== r.from && say(r.land) !== from
    const land = apart ? `(${r.part ? 'part of ' : ''}${say(r.land!)})` : ''
    const told = (sign: Told['sign'], text: string) => [{ year: r.year, sign, km2: r.km2, text }]

    if (mine(r.to) && r.free) return told('', from ? `Independent from ${from}` : 'Independent')
    if (mine(r.to)) return told('+', `${from ? `from ${from}` : land ? '' : 'that no state held'} ${land}`.trim())
    if (mine(r.from) && r.to !== null)
      return told('−', r.free ? `as ${say(r.to)} became independent` : `to ${say(r.to)} ${land}`.trim())
    if (mine(r.land) && r.to !== null)
      return told('', `${r.part ? 'Part passed' : 'Passed'}${from ? ` from ${from}` : ''} to ${say(r.to)}`)
    return []
  })
}

/** What the panel says of a place's land since the survey before the one shown. A map drawing it
 *  bigger isn't a gain: Uruguay's border moves 24 km out and back between surveys. */
export function landSince(
  list: Transfers,
  at: {
    names: string[]
    year: number
    shown: number
    before: number
    /** How much bigger the shown survey draws it than the one before (see reach.ts). */
    change?: number
    /** Land the maps show it took and the list leaves out (see build-gains.mjs). */
    unlisted?: [from: string, km2: number][]
  },
): { from: number; covered: boolean; told: Told[]; note?: string } {
  const codes = codesOf(list, at.names, at.year)
  const after = Math.max(at.before, LISTED - 1)
  const told = transfersOf(list, codes, after, at.year)
  const covered = codes.length > 0 && at.year >= LISTED

  let note: string | undefined
  if (at.unlisted?.length) {
    const lands = at.unlisted.map(([from, size]) => `${km2(size)} from ${from}`).join(' and ')
    note = `The ${at.shown} map also shows ${lands}, which the list leaves out.`
  } else if (at.change && !told.length && !transfersOf(list, codes, after, at.shown + SETTLED).length) {
    const drawn = `The ${at.shown} map draws it ${km2(Math.abs(at.change))} ${at.change > 0 ? 'bigger' : 'smaller'} than the ${at.before} one`
    note =
      at.shown < LISTED
        ? `${drawn}. The list of transfers starts in ${LISTED}, so this isn’t checked.`
        : covered
          ? `${drawn}, but no transfer is recorded, so it may only be drawn differently.`
          : `${drawn}. The list of transfers doesn’t cover this place, so this isn’t checked.`
  } else if (at.year >= LISTED && !codes.length) note = 'The list of transfers doesn’t cover this place.'
  else if (at.year < LISTED && at.change === 0) note = `The ${at.shown} map draws it about the same as the ${at.before} one.`
  return { from: at.year < LISTED ? at.before : Math.max(at.before, LISTED), covered, told, note }
}
