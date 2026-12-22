/** Battles and wars, built at release time by scripts/build-conflicts.mjs. */
import { ON_MAP } from './sides.ts'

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
  /** The last day of a battle that ran longer than one. */
  end?: string
  /** How many Wikipedias cover it: what a long war's few stops are chosen by. */
  fame?: number
}

/** What a battle's Wikipedia fact box says (scripts/build-battle-facts.mjs). Lists are the
 *  box's sides, in its order, which does not say who attacked. */
export type Facts = {
  sides: string[][]
  result?: string
  led?: string[][]
  lost?: string[]
  /** The day it began, and ended, by Wikipedia; only there when Wikidata says otherwise. */
  when?: string[]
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

let facts: Promise<Record<string, Facts>> | undefined
export const loadFacts = (): Promise<Record<string, Facts>> =>
  (facts ??= fetch('battle-facts.json').then((r) => r.json()))

export const dateText = (day: string | number) =>
  // Days parse as midnight UTC; read in local time, west of Greenwich they'd show the day before.
  new Date(day).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

export const whenFought = (b: Battle): string =>
  !b.day ? String(b.year) : b.end ? `${dateText(b.day)} – ${dateText(b.end)}` : dateText(b.day)

/** The days between the old Julian calendar and ours, when two dates for a battle are exactly
 *  that far apart; 0 when they simply disagree. */
export function calendarGap(a: string, b: string): number {
  const century = Math.floor(Number(a.slice(0, 4)) / 100)
  const gap = century - Math.floor(century / 4) - 2
  return Math.abs(Date.parse(a) - Date.parse(b)) === gap * 86_400_000 ? gap : 0
}

export const battlesIn = (battles: Battle[], year: number): Battle[] =>
  battles.filter((b) => b.year === year)

/** Wars underway that year, shortest first. Wikidata carries umbrella entries like
 *  "Mexican Indian Wars, 1519–1933" that are true of almost any year and say almost
 *  nothing about this one, so the wars actually being fought come first. */
export const warsIn = (wars: War[], year: number): War[] =>
  wars
    .filter((w) => w.from <= year && year <= (w.to ?? w.from))
    .sort((a, b) => (a.to ?? a.from) - a.from - ((b.to ?? b.from) - b.from) || a.from - b.from)

/** Which realms on the map a war's belligerents are: the same name, or one checked by hand
 *  in sides.ts. A side that is neither is left out rather than guessed at. */
export function matchSides(sides: string[], onMap: Iterable<string>): Map<string, string> {
  const realms = new Set(onMap)
  const found = new Map<string, string>()
  for (const side of sides) {
    const match = [...(ON_MAP.get(side) ?? []), side].find((name) => realms.has(name))
    if (match) found.set(side, match)
  }
  return found
}

export const realmsAtWar = (sides: string[], onMap: Iterable<string>): Set<string> =>
  new Set(matchSides(sides, onMap).values())
