import type { RealmName } from './borders'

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

/** Match a Wikidata jurisdiction ("Kingdom of France") to a realm the map actually draws. */
export function bestRealmFor(label: string, index: RealmName[]): RealmName | undefined {
  const want = label.trim().toLowerCase()
  if (!want) return undefined
  return (
    index.find((e) => e.name.toLowerCase() === want) ??
    index.find((e) => want.includes(e.name.toLowerCase()) && e.name.length > 3) ??
    index.find((e) => e.name.toLowerCase().includes(want))
  )
}

const WIKIDATA_API = 'https://www.wikidata.org/w/api.php'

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
  const res = await fetch(`${WIKIDATA_API}?${params}`)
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
  const res = await fetch(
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
