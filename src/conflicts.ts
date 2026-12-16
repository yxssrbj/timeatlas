/** Battles and wars, built at release time by scripts/build-conflicts.mjs. */
import { namesMatch } from './text.ts'

export type Battle = {
  id: string
  name: string
  year: number
  lon: number
  lat: number
  /** The day it was fought, so a campaign can be walked in order. */
  day: string
  /** The wars and campaigns it was part of, by Wikidata id. */
  of: string[]
  /** How many were there, and how many died, where Wikidata records it. */
  men?: number
  dead?: number
}

export type War = {
  id: string
  name: string
  from: number
  to?: number
  /** Belligerents, as each source names them. */
  sides: string[]
  source: 'wikidata' | 'correlates-of-war'
}

export type Conflicts = { battles: Battle[]; wars: War[] }

let data: Promise<Conflicts> | undefined
export const loadConflicts = (): Promise<Conflicts> =>
  (data ??= fetch('conflicts.json').then((r) => r.json()))

export const battlesIn = (battles: Battle[], year: number): Battle[] =>
  battles.filter((b) => b.year === year)

/** Wars underway that year, shortest first. Wikidata carries umbrella entries like
 *  "Mexican Indian Wars, 1519–1933" that are true of almost any year and say almost
 *  nothing about this one, so the wars actually being fought come first. */
export const warsIn = (wars: War[], year: number): War[] =>
  wars
    .filter((w) => w.from <= year && year <= (w.to ?? w.from))
    .sort((a, b) => (a.to ?? a.from) - a.from - ((b.to ?? b.from) - b.from) || a.from - b.from)

/** Which realms on the map a war's belligerents correspond to. Names drift between
 *  sources ("Turkey" for the Ottoman Empire), so an unmatched side is simply left out. */
export function matchSides(sides: string[], onMap: Iterable<string>): Map<string, string> {
  const realms = [...onMap]
  const found = new Map<string, string>()
  for (const side of sides) {
    const want = side.toLowerCase()
    const match =
      realms.find((r) => r.toLowerCase() === want) ?? realms.find((r) => namesMatch(want, r))
    if (match) found.set(side, match)
  }
  return found
}

export const realmsAtWar = (sides: string[], onMap: Iterable<string>): Set<string> =>
  new Set(matchSides(sides, onMap).values())
