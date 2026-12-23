import type { RealmName } from './borders'
import type { Breakthrough } from './breakthroughs.ts'
import type { City } from './cities.ts'
import type { Battle, War } from './conflicts.ts'
import { nearestSnapshot } from './borders.ts'
import { FIRST, statusOf } from './status.ts'

export type YearHit = { kind: 'year'; label: string; note: string; year: number }
/** `name` is the map's own name for the shape, which can differ from the label. */
export type RealmHit = { kind: 'realm'; label: string; note: string; year: number; name: string }
export type PersonHit = { kind: 'person'; label: string; note: string; qid: string }
export type BattleHit = { kind: 'battle'; label: string; note: string; year: number; battle: Battle }
export type WarHit = { kind: 'war'; label: string; note: string; year: number; war: War }
export type CityHit = { kind: 'city'; label: string; note: string; year: number; city: City }
export type FindHit = { kind: 'find'; label: string; note: string; year: number; find: Breakthrough }
export type OwnHit = RealmHit | BattleHit | WarHit | CityHit | FindHit
export type Suggestion = YearHit | OwnHit | PersonHit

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

/** A name to search by, the years it was in use, and the map's own name where it differs. */
export type Findable = { name: string; years: number[]; keys?: Record<number, string> }

/** The map's names only hold for its survey years. From 1918 on, each place is listed under
 *  what it was called in every single year, so "Israel" starts in 1948 and "Gold Coast" ends. */
export function findable(index: RealmName[], surveys: number[], last: number): Findable[] {
  const found = new Map<string, Findable>()
  const listed = (name: string) => {
    if (!found.has(name)) found.set(name, { name, years: [], keys: {} })
    return found.get(name)!
  }
  for (const entry of index)
    for (const year of entry.years) if (year < FIRST) listed(entry.name).years.push(year)
  for (let year = FIRST; year <= last; year++) {
    const survey = nearestSnapshot(year, surveys)
    const size = (e: RealmName) => e.reach?.[survey]?.[0] ?? 0
    // The largest first, so it is the one a shared name points at.
    const drawn = index.filter((e) => e.years.includes(survey)).sort((a, b) => size(b) - size(a))
    for (const { name } of drawn) {
      const { years, keys } = listed(statusOf({ NAME: name, SUBJECTO: name }, year).name)
      if (years.at(-1) === year) continue
      years.push(year)
      keys![year] = name
    }
  }
  return [...found.values()]
}

/** What the map calls the realm that went by this name in that year. */
export const keyAt = (entry: Findable, year: number): string => entry.keys?.[year] ?? entry.name

/** Lower case, with accents, dashes and apostrophes gone: "merida" has to find Mérida. */
const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\p{M}'’]/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()

/** Something of ours that search can find. `words` adds the year and other names to its own,
 *  `story` is text that mentions it, and `known` puts the best known first. */
export type Entry = {
  name: string
  words: string
  story?: string
  known: number
  hit: (near: number) => OwnHit
}

type Ours = { realms: Findable[]; battles: Battle[]; wars: War[]; cities: City[]; finds: Breakthrough[] }

/** Everything on our map, by kind in the order equally good matches are listed. */
export function lookup({ realms, battles, wars, cities, finds }: Ours): Entry[] {
  const entry = (name: string, more: string, known: number, hit: Entry['hit'], story?: string): Entry => ({
    name: fold(name),
    words: ` ${fold(`${name} ${more}`)}`,
    story: story && ` ${fold(story)} `,
    known,
    hit,
  })
  return [
    ...realms.map((realm) =>
      entry(realm.name, '', 0, (near) => {
        const year = nearestYear(realm.years, near)
        const note =
          realm.years.length > 1
            ? `on the map ${realm.years[0]}–${realm.years[realm.years.length - 1]}`
            : `on the map in ${realm.years[0]}`
        return { kind: 'realm', label: realm.name, note, year, name: keyAt(realm, year) }
      }),
    ),
    ...wars.map((war) =>
      entry(war.name, `${war.from}`, 0, () => {
        const when = !war.to ? `from ${war.from}` : war.to === war.from ? war.from : `${war.from}–${war.to}`
        return { kind: 'war', label: war.name, note: `war · ${when}`, year: war.from, war }
      }),
    ),
    ...cities
      // As in citiesNear: without people today or a date it ended, we can't say it still stood.
      .filter((c) => (c.pop || c.to) && (c.to ?? FIRST_YEAR) >= FIRST_YEAR)
      .map((city) =>
        entry(city.name, '', city.pop ?? 0, (near) => {
          const since = (city.from ?? 0) > FIRST_YEAR ? city.from : undefined
          const dates =
            since && city.to
              ? ` · recorded ${since}–${city.to}`
              : since
                ? ` · recorded from ${since}`
                : city.to
                  ? ` · recorded until ${city.to}`
                  : ''
          const year = Math.min(Math.max(near, since ?? near), city.to ?? Infinity)
          return { kind: 'city', label: city.name, note: `city${dates}`, year, city }
        }),
      ),
    ...finds.map((find) =>
      entry(
        find.name,
        `${find.year} ${find.article}`,
        0,
        () => ({ kind: 'find', label: find.name, note: `breakthrough · ${find.year}`, year: find.year, find }),
        find.story,
      ),
    ),
    ...battles.map((battle) =>
      entry(battle.name, `${battle.year}`, battle.fame ?? 0, () => ({
        kind: 'battle',
        label: battle.name,
        note: `battle · ${battle.year}`,
        year: battle.year,
        battle,
      })),
    ),
  ]
}

const KINDS = ['realm', 'war', 'city', 'find', 'battle']

/** Exact name first, then names that start with the query, then any word that does, then
 *  names that contain it, and last the breakthroughs whose story mentions it. */
export function match(entries: Entry[], query: string, near: number, limit = 8): OwnHit[] {
  const q = fold(query)
  if (q.length < 2) return []
  const scored: { entry: Entry; score: number }[] = []
  for (const entry of entries) {
    const score =
      entry.name === q
        ? 0
        : entry.name.startsWith(q)
          ? 1
          : entry.words.includes(` ${q}`)
            ? 2
            : entry.name.includes(q)
              ? 3
              : q.length > 3 && entry.story?.includes(` ${q} `)
                ? 4
                : -1
    if (score >= 0) scored.push({ entry, score })
  }
  return scored
    .map(({ entry, score }) => ({ entry, score, hit: entry.hit(near) }))
    .sort(
      (a, b) =>
        a.score - b.score ||
        KINDS.indexOf(a.hit.kind) - KINDS.indexOf(b.hit.kind) ||
        b.entry.known - a.entry.known ||
        a.entry.name.length - b.entry.name.length,
    )
    .slice(0, limit)
    .map(({ hit }) => hit)
}

/** Nothing in the search box may hang: a lookup that stalls has to say so. */
const SECONDS = 15

async function wikidata(params: Record<string, string>): Promise<any> {
  const query = new URLSearchParams({ format: 'json', origin: '*', ...params })
  const res = await fetch(`https://www.wikidata.org/w/api.php?${query}`, {
    signal: AbortSignal.timeout(SECONDS * 1000),
  })
  if (!res.ok) throw new Error(`wikidata ${res.status}`)
  const data = await res.json()
  // It turns requests down with a 200 and an error inside.
  if (data.error) throw new Error(`wikidata ${data.error.code}`)
  return data
}

/** People by name. Everything else we can show is already on our own map. */
export async function searchPeople(query: string): Promise<PersonHit[]> {
  const named = (
    await wikidata({ action: 'wbsearchentities', language: 'en', uselang: 'en', type: 'item', limit: '20', search: query })
  ).search as { id: string; pageid: number; label?: string; description?: string }[]
  if (!named.length) return []
  const human = await wikidata({
    action: 'query',
    list: 'search',
    srlimit: '20',
    srprop: '',
    srinfo: '',
    srsearch: `haswbstatement:P31=Q5 pageid:${named.map((hit) => hit.pageid).join('|')}`,
  })
  const people = new Set(human.query.search.map((hit: { title: string }) => hit.title))
  return named
    .filter((hit) => hit.label && people.has(hit.id))
    .slice(0, 5)
    .map((hit) => ({ kind: 'person', label: hit.label!, note: hit.description ?? 'a person on Wikidata', qid: hit.id }))
}

type Claim = { rank: string; mainsnak: { datavalue?: { value: any } } }

/** What Wikidata puts forward: its preferred statements, or else all it hasn't withdrawn. */
function stated(claims: Claim[]): any[] {
  const preferred = claims.filter((c) => c.rank === 'preferred')
  return (preferred.length ? preferred : claims.filter((c) => c.rank === 'normal')).flatMap(
    (c) => c.mainsnak.datavalue?.value ?? [],
  )
}

/** The one value all agree on: where sources differ, we don't choose. */
const agreed = <T>(values: T[]): T | undefined => (new Set(values).size === 1 ? values[0] : undefined)

/** Wikidata writes "some time in the 1600s" as 1600 with a precision under 9, a year. */
export const recordedYear = (claims: Claim[]): number | undefined =>
  agreed(stated(claims).filter((v) => v.precision >= 9).map((v) => parseInt(v.time, 10)))

export type Spot = { name: string; lon: number; lat: number; year: number; note?: string }

/** Where and when to put someone on the map: their birth, or their death if the map starts
 *  after it. Only a single recorded place and year will do. */
export async function placePerson(qid: string, name: string, last: number): Promise<Spot | undefined> {
  const claims = async (property: string): Promise<Claim[]> =>
    (await wikidata({ action: 'wbgetclaims', entity: qid, property })).claims[property] ?? []

  for (const [verb, where, when] of [
    ['was born', 'P19', 'P569'],
    ['died', 'P20', 'P570'],
  ]) {
    const [places, dates] = await Promise.all([claims(where), claims(when)])
    const year = recordedYear(dates)
    const place = agreed(stated(places).map((v) => v.id as string))
    if (!place || year === undefined || year < FIRST_YEAR || year > last) continue
    const pages = (
      await wikidata({ action: 'query', prop: 'entityterms|coordinates', wbetterms: 'label', uselang: 'en', titles: place })
    ).query.pages
    const page: any = Object.values(pages)[0]
    const at = page?.coordinates?.[0]
    const town = page?.entityterms?.label?.[0]
    if (at && town) return { name: town, lon: at.lon, lat: at.lat, year, note: `${name} ${verb} at ${town} in ${year}.` }
  }
  return undefined
}
