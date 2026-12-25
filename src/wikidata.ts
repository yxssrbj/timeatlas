import type { Realm } from './borders'

export type Ruler = {
  name: string
  /** The office held, e.g. "sultan of the Ottoman Empire". */
  title?: string
  image?: string
  from?: number
  to?: number
  /** 0 named on the state itself, 1 head of state, 2 head of government. */
  rank: number
}

export type HistEvent = {
  label: string
  year: number
  /** A couple of sentences, so the panel is worth reading on its own. */
  summary?: string
  /** Where it came from — every event carries provenance (see PLAN.md). */
  source: string
  status: 'verified' | 'community'
}

/** The Wikipedia half: one quick call, so the panel has something to show at once. */
export type Page = { title: string; qid?: string; extract?: string; thumbnail?: string }

/** The Wikidata half: slower queries, filled in behind the page. */
/** Intro extracts for several articles in one call, keyed by the title asked for. */
async function wikipediaExtracts(titles: string[], sentences = 2): Promise<Map<string, string>> {
  const out = new Map<string, string>()
  if (!titles.length) return out
  const params = new URLSearchParams({
    action: 'query',
    format: 'json',
    origin: '*',
    redirects: '1',
    prop: 'extracts',
    exintro: '1',
    explaintext: '1',
    exsentences: String(sentences),
    exlimit: 'max',
    titles: titles.join('|'),
  })
  const res = await fetch(`${WIKIPEDIA}?${params}`)
  if (!res.ok) return out
  const data = await res.json()
  const byTitle = new Map<string, string>()
  for (const page of Object.values<any>(data?.query?.pages ?? {}))
    if (page.extract) byTitle.set(page.title, page.extract)
  // A title we asked for may have been normalised or redirected on the way.
  const hop = new Map<string, string>()
  for (const list of ['normalized', 'redirects'] as const)
    for (const step of data?.query?.[list] ?? []) hop.set(step.from, step.to)
  for (const title of titles) {
    const landed = hop.get(title) ?? title
    const extract = byTitle.get(landed) ?? byTitle.get(hop.get(landed) ?? landed)
    if (extract) out.set(title, extract)
  }
  return out
}

/** Keep the ruler shown next to the year the user is looking at. */
export function rulersAt(all: Ruler[], year: number): Ruler[] {
  const dated = all.filter((r) => r.from !== undefined || r.to !== undefined)
  const covering = dated.filter((r) => (r.from ?? -Infinity) <= year && year <= (r.to ?? Infinity))
  // Undated entries are a last resort: once any dates are on record, trust them and show
  // nobody rather than offering, say, Libya's 1970s prime ministers as the rulers of 1914.
  const picked = covering.length ? covering : dated.length ? [] : all
  const seen = new Set<string>()
  return [...picked]
    // Sovereigns before ministers, so the person who actually reigned comes first.
    .sort((a, b) => a.rank - b.rank)
    .filter((r) => !seen.has(r.name) && seen.add(r.name))
    .slice(0, 4)
}

const WIKIPEDIA = 'https://en.wikipedia.org/w/api.php'
const WIKIDATA_API = 'https://www.wikidata.org/w/api.php'
const SPARQL = 'https://query.wikidata.org/sparql'

const titleFromUrl = (url: string): string | undefined => {
  const m = /\/wiki\/(.+)$/.exec(url)
  return m ? decodeURIComponent(m[1]) : undefined
}

/** Things a realm is not. Wikipedia's search answers a bare name with whatever ranks
 *  first, which for "Thiin" is a language, for "Wakaya" an island in Fiji and for
 *  "Pisones" a poem by Horace. Checked against Wikidata's own one-line description, which
 *  also names a disambiguation page as one. */
const NOT_A_REALM =
  /\b(language|dialect|poem|film|song|album|novel|book|surname|given name|genus|species|disambiguation|island in|municipality|crater|mountain|river)\b/i

/** Could this entity be the realm standing there that year? Dates it cannot have lived
 *  through rule it out: Illinois the US state begins in 1818, so it is not the Illinois
 *  of 1700. Nothing on record is not a reason to reject — most peoples carry no dates. */
export function couldBeRealm(
  facts: { description?: string; born?: number; died?: number },
  year: number,
): boolean {
  if (facts.description && NOT_A_REALM.test(facts.description)) return false
  if (facts.born !== undefined && facts.born > year) return false
  if (facts.died !== undefined && facts.died < year) return false
  return true
}

/** One entity's description and life span, in a single call. */
async function entityFacts(qid: string) {
  const params = new URLSearchParams({
    action: 'wbgetentities',
    format: 'json',
    origin: '*',
    props: 'claims|descriptions',
    languages: 'en',
    ids: qid,
  })
  const res = await fetch(`${WIKIDATA_API}?${params}`)
  if (!res.ok) return undefined
  const entity = (await res.json())?.entities?.[qid]
  if (!entity) return undefined
  const when = (prop: string) =>
    yearOf(entity.claims?.[prop]?.[0]?.mainsnak?.datavalue?.value?.time)
  return {
    description: entity.descriptions?.en?.value as string | undefined,
    born: when('P571') ?? when('P580'),
    died: when('P576') ?? when('P582'),
  }
}

/** Realm name -> Wikidata id, built at release time by scripts/build-crosswalk.mjs. A name
 *  in here was matched against Wikidata's own labels and aliases and existed while the map
 *  drew that name, so it is an answer rather than a guess, and it answers for every year
 *  the name appears. A name missing from it falls back to the checked search below. */
let crosswalk: Promise<Record<string, string>> | undefined
const realmIds = (): Promise<Record<string, string>> =>
  (crosswalk ??= fetch('borders/realms.json')
    .then((r) => (r.ok ? r.json() : {}))
    .catch(() => ({})))

async function wikipediaPage(realm: Realm, year: number, article?: string) {
  const known = (await realmIds())[realm.NAME]
  const direct =
    article ??
    (realm.wikipedia
      ? titleFromUrl(realm.wikipedia)
      : known
        ? (await articleTitles([known])).get(known)
        : undefined)
  // Known, but with no article of its own: the id alone still carries rulers and events.
  if (known && !direct) return { title: realm.NAME, qid: known }
  const params = new URLSearchParams({
    action: 'query',
    format: 'json',
    origin: '*',
    redirects: '1',
    prop: 'pageprops|extracts|pageimages',
    exintro: '1',
    explaintext: '1',
    exsentences: '3',
    pithumbsize: '320',
    ...(direct ? { titles: direct } : { generator: 'search', gsrsearch: realm.NAME, gsrlimit: '1' }),
  })
  const res = await fetch(`${WIKIPEDIA}?${params}`)
  if (!res.ok) throw new Error(`wikipedia ${res.status}`)
  const data = await res.json()
  const page: any = Object.values(data?.query?.pages ?? {})[0]
  if (!page || page.missing !== undefined) return undefined
  const qid = page.pageprops?.wikibase_item as string | undefined
  // A link from the border source is an assertion; a search hit is a guess, so it is the
  // guess that has to prove itself. Walking further down the results only finds the next
  // piece of noise (Modena's second hit is a Ferrari), so a failed check shows nothing.
  if (!direct && qid) {
    const facts = await entityFacts(qid)
    if (facts && !couldBeRealm(facts, year)) return undefined
  }
  return {
    title: page.title as string,
    qid,
    extract: page.extract as string | undefined,
    thumbnail: page.thumbnail?.source as string | undefined,
  }
}

async function sparql(query: string): Promise<any[]> {
  const res = await fetch(`${SPARQL}?format=json&query=${encodeURIComponent(query)}`, {
    headers: { Accept: 'application/sparql-results+json' },
  })
  if (!res.ok) throw new Error(`wikidata ${res.status}`)
  const data = await res.json()
  return data?.results?.bindings ?? []
}

const yearOf = (iso?: string): number | undefined => {
  if (!iso) return undefined
  // Wikidata writes years before 1 CE as "-0044-..." and, through the entity API, years
  // after it as "+1818-...", so both signs have to be allowed through.
  const m = /^([+-]?\d+)/.exec(iso)
  return m ? Number(m[1]) : undefined
}

const RULER_TAIL = `
      OPTIONAL { ?st pq:P580 ?start }
      OPTIONAL { ?st pq:P582 ?end }
      OPTIONAL { ?who wdt:P18 ?img }
      SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }`

async function fetchRulers(qid: string): Promise<Ruler[]> {
  // Modern states name their head of state on the state itself; historical ones usually
  // don't, and are only reachable through the offices that answered to them. Offices are
  // ranked so a sovereign outranks a minister who served the same year.
  const onTheState = `
    SELECT ?whoLabel ?posLabel ?img ?start ?end WHERE {
      wd:${qid} p:P35 ?st . ?st ps:P35 ?who .${RULER_TAIL}
    } LIMIT 200`
  const throughOffices = `
    SELECT ?whoLabel ?posLabel ?img ?start ?end ?rank WHERE {
      VALUES (?kind ?rank) { (wd:Q48352 1) (wd:Q2285706 2) }
      ?pos wdt:P1001 wd:${qid} ; wdt:P279* ?kind .
      ?who p:P39 ?st . ?st ps:P39 ?pos .${RULER_TAIL}
    } LIMIT 400`

  const read = (rows: any[], fallbackRank: number): Ruler[] =>
    rows.map((r) => ({
      name: r.whoLabel?.value as string,
      title: r.posLabel?.value as string | undefined,
      image: r.img?.value as string | undefined,
      from: yearOf(r.start?.value),
      to: yearOf(r.end?.value),
      rank: r.rank ? Number(r.rank.value) : fallbackRank,
    }))

  const [onState, offices] = await Promise.all([
    sparql(onTheState).catch(() => []),
    sparql(throughOffices).catch(() => []),
  ])

  return [...read(onState, 0), ...read(offices, 1)]
    // Unlabelled items come back as bare Q-ids, which say nothing to a reader.
    .filter((r) => r.name && !/^Q\d+$/.test(r.name))
}

/** Wikidata hangs a lot of non-events off a country: coins, stamps, medals and the
 *  "1914 in Algeria" year articles. Asking SPARQL to exclude them costs ten times the
 *  query, so read each item's type and drop them here instead. */
const NOT_EVENTS = new Set([
  'Q18340514', // events in a specific year or time period
  'Q113813711', // coin type
  'Q41207', // coin
  'Q47433', // banknote
  'Q37930', // postage stamp
  'Q131647', // medal
])

const qidOf = (uri?: string) => uri?.split('/').pop()

/** Which Wikipedia article each item has, if any. Asking SPARQL for the sitelink costs
 *  ten seconds on a busy country; this call answers in under one. */
/** Wikidata's own one-line description, kept as a fallback for items with no article. */
const blurbs = new Map<string, string>()

async function articleTitles(qids: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>()
  if (!qids.length) return out
  const params = new URLSearchParams({
    action: 'wbgetentities',
    format: 'json',
    origin: '*',
    props: 'sitelinks|descriptions',
    sitefilter: 'enwiki',
    languages: 'en',
    ids: qids.join('|'),
  })
  const res = await fetch(`${WIKIDATA_API}?${params}`)
  if (!res.ok) return out
  const data = await res.json()
  for (const [qid, entity] of Object.entries<any>(data?.entities ?? {})) {
    const title = entity?.sitelinks?.enwiki?.title
    if (title) out.set(qid, title)
    const blurb = entity?.descriptions?.en?.value
    if (blurb) blurbs.set(qid, blurb)
  }
  return out
}

async function fetchEvents(qid: string, year: number): Promise<HistEvent[]> {
  const rows = await sparql(`
    SELECT ?e ?eLabel ?eDescription ?date ?type WHERE {
      ?e wdt:P17 wd:${qid} .
      { ?e wdt:P585 ?date } UNION { ?e wdt:P580 ?date }
      FILTER(YEAR(?date) >= ${year - 15} && YEAR(?date) <= ${year + 15})
      OPTIONAL { ?e wdt:P31 ?type }
      SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
    } LIMIT 400`)

  // An item can carry several types; one bad one disqualifies it.
  const rejected = new Set(
    rows.filter((r) => NOT_EVENTS.has(qidOf(r.type?.value) ?? '')).map((r) => r.e.value),
  )

  const seen = new Set<string>()
  const picked = rows
    .filter((r) => !rejected.has(r.e.value))
    .map((r) => ({
      label: r.eLabel?.value as string,
      year: yearOf(r.date?.value) ?? year,
      // Wikidata's own one-liner, used when there's no article to quote.
      summary: r.eDescription?.value as string | undefined,
      source: r.e.value as string,
      status: 'verified' as const,
    }))
    // Unlabelled items come back as bare Q-ids, which say nothing to a reader.
    .filter((e) => e.label && !/^Q\d+$/.test(e.label) && !seen.has(e.label) && seen.add(e.label))
    .sort((a, b) => Math.abs(a.year - year) - Math.abs(b.year - year))
    .slice(0, 12)
    .sort((a, b) => a.year - b.year)

  const titles = await articleTitles(
    picked.map((e) => qidOf(e.source) ?? '').filter(Boolean),
  ).catch(() => new Map<string, string>())
  const extracts = await wikipediaExtracts([...titles.values()]).catch(
    () => new Map<string, string>(),
  )

  return picked.map((event) => {
    const title = titles.get(qidOf(event.source) ?? '')
    return { ...event, summary: (title && extracts.get(title)) || event.summary }
  })
}

const pages = new Map<string, Promise<Page>>()
const details = new Map<string, Promise<unknown>>()

/** `article` is the one to open when the place went by another name or ruler that year. */
export function loadPage(realm: Realm, year: number, article?: string): Promise<Page> {
  // Keyed by year as well as name: whether a match can be the realm depends on the year.
  const key = `${realm.NAME}|${year}|${article ?? ''}`
  let pending = pages.get(key)
  if (!pending) {
    pending = wikipediaPage(realm, year, article).then((page) => page ?? { title: realm.NAME })
    pages.set(key, pending)
  }
  return pending
}

/** The opening lines of whatever Wikipedia says about one Wikidata item. */
export async function loadSummary(qid: string): Promise<string | undefined> {
  const key = `summary|${qid}`
  let pending = details.get(key) as Promise<string | undefined> | undefined
  if (!pending) {
    pending = loadSummaries([qid]).then((found) => found.get(qid))
    details.set(key, pending)
  }
  return pending
}

/** The same for several items at once, at most 20: Wikipedia sends no more extracts a call. */
export async function loadSummaries(qids: string[], sentences?: number): Promise<Map<string, string>> {
  const titles = await articleTitles(qids)
  const extracts = await wikipediaExtracts([...titles.values()], sentences)
  const out = new Map<string, string>()
  for (const qid of qids) {
    // No article: Wikidata's own one-liner beats an empty panel.
    const summary = extracts.get(titles.get(qid) ?? '') ?? blurbs.get(qid)
    if (summary) out.set(qid, summary)
  }
  return out
}

/** Rulers and events are fetched apart so each shows the moment it lands. Every ruler on
 *  record comes back at once; rulersAt() picks the ones for a year. */
export function loadRulers(qid: string): Promise<Ruler[]> {
  const key = `rulers|${qid}`
  let pending = details.get(key) as Promise<Ruler[]> | undefined
  if (!pending) {
    pending = fetchRulers(qid)
    details.set(key, pending)
  }
  return pending
}

export function loadEvents(qid: string, year: number): Promise<HistEvent[]> {
  const key = `events|${qid}|${year}`
  let pending = details.get(key) as Promise<HistEvent[]> | undefined
  if (!pending) {
    pending = fetchEvents(qid, year)
    details.set(key, pending)
  }
  return pending
}
