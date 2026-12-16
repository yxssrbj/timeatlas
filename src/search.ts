import type { RealmName } from './borders'
import { mentionsWord } from './text.ts'

export type YearHit = { kind: 'year'; label: string; note: string; year: number }
export type RealmHit = { kind: 'realm'; label: string; note: string; year: number; name: string }
export type PersonHit = { kind: 'person'; label: string; note: string; qid: string }
export type Suggestion = YearHit | RealmHit | PersonHit

export const FIRST_YEAR = 1500

/** The snapshot year closest to where the slider already is. */
export const nearestYear = (years: number[], near: number): number =>
  years.reduce((best, y) => (Math.abs(y - near) < Math.abs(best - near) ? y : best))

export function yearSuggestion(query: string, last: number): YearHit | undefined {
  const m = /^\s*(\d{3,4})\s*$/.exec(query)
  if (!m) return undefined
  const year = Number(m[1])
  if (year < FIRST_YEAR || year > last) return undefined
  return { kind: 'year', label: String(year), note: 'go to this year', year }
}

/** Exact name first, then names that start with the query, then any that contain it. */
export function matchRealms(
  index: RealmName[],
  query: string,
  near: number,
  limit = 6,
): RealmHit[] {
  const q = query.trim().toLowerCase()
  if (q.length < 2) return []
  const scored: { entry: RealmName; score: number }[] = []
  for (const entry of index) {
    const name = entry.name.toLowerCase()
    const score = name === q ? 0 : name.startsWith(q) ? 1 : name.includes(q) ? 2 : -1
    if (score >= 0) scored.push({ entry, score })
  }
  return scored
    .sort((a, b) => a.score - b.score || a.entry.name.length - b.entry.name.length)
    .slice(0, limit)
    .map(({ entry }) => {
      const year = nearestYear(entry.years, near)
      const span =
        entry.years.length > 1
          ? `on the map ${entry.years[0]}–${entry.years[entry.years.length - 1]}`
          : `on the map in ${entry.years[0]}`
      return { kind: 'realm' as const, label: entry.name, note: span, year, name: entry.name }
    })
}

/** Match a Wikidata name ("Kingdom of France") to a realm the map actually draws. */
export function bestRealmFor(label: string, index: RealmName[]): RealmName | undefined {
  const want = label.trim().toLowerCase()
  if (want.length < 3) return undefined

  const exact = index.find((e) => e.name.toLowerCase() === want)
  if (exact) return exact

  // A realm named inside the label — "France" within "Kingdom of France". The longest
  // such name is the most specific one.
  const named = index
    .filter((e) => e.name.length > 3 && mentionsWord(e.name, want))
    .sort((a, b) => b.name.length - a.name.length)
  if (named.length) return named[0]

  // The other way round: the label named inside a realm, where the shortest wins.
  return index
    .filter((e) => mentionsWord(want, e.name))
    .sort((a, b) => a.name.length - b.name.length)[0]
}

const WIKIDATA_API = 'https://www.wikidata.org/w/api.php'

/** Nothing in the search box may hang: a lookup that stalls has to say so. */
const SECONDS = 15
const bounded = (url: string, init?: RequestInit) =>
  fetch(url, { ...init, signal: AbortSignal.timeout(SECONDS * 1000) })

export async function searchEntities(query: string): Promise<PersonHit[]> {
  const params = new URLSearchParams({
    action: 'wbsearchentities',
    format: 'json',
    origin: '*',
    language: 'en',
    uselang: 'en',
    type: 'item',
    limit: '5',
    search: query,
  })
  const res = await bounded(`${WIKIDATA_API}?${params}`)
  if (!res.ok) return []
  const data = await res.json()
  return (data?.search ?? []).map((hit: any) => ({
    kind: 'person' as const,
    label: hit.label as string,
    note: (hit.description as string) ?? 'on Wikidata',
    qid: hit.id as string,
  }))
}

export type Placed = { name: string; year: number }

/** Where and when to put someone on the map: the office they held, else their lifetime. */
export async function placePerson(qid: string, index: RealmName[]): Promise<Placed | undefined> {
  const query = `
    SELECT ?jurLabel ?start ?end ?born ?died WHERE {
      { wd:${qid} p:P39 ?st . ?st ps:P39 ?pos . ?pos wdt:P1001 ?jur .
        OPTIONAL { ?st pq:P580 ?start } OPTIONAL { ?st pq:P582 ?end } }
      UNION
      { wd:${qid} wdt:P27 ?jur .
        OPTIONAL { wd:${qid} wdt:P569 ?born } OPTIONAL { wd:${qid} wdt:P570 ?died } }
      SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
    } LIMIT 40`
  const res = await bounded(
    `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(query)}`,
    { headers: { Accept: 'application/sparql-results+json' } },
  )
  if (!res.ok) return undefined
  const rows: any[] = (await res.json())?.results?.bindings ?? []

  const year = (iso?: string) => {
    const m = iso && /^(-?\d+)/.exec(iso)
    return m ? Number(m[1]) : undefined
  }

  for (const row of rows) {
    const realm = bestRealmFor(row.jurLabel?.value ?? '', index)
    if (!realm) continue
    const when =
      year(row.start?.value) ??
      year(row.end?.value) ??
      // No term dates: their thirties are a fair guess at when they mattered.
      (year(row.born?.value) !== undefined ? year(row.born!.value)! + 35 : undefined) ??
      year(row.died?.value)
    return { name: realm.name, year: nearestYear(realm.years, when ?? realm.years[0]) }
  }
  return undefined
}
