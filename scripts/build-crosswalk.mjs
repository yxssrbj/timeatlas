// Builds public/borders/realms.json: realm name -> Wikidata id, so the panel knows what it
// is looking at instead of searching Wikipedia for the name and hoping.
//
// Searching cannot be made to work: a full-text search for "Pisones" opens a poem by
// Horace, and reading further down only finds the next piece of noise. So a name is matched
// here, once, against Wikidata's own labels and aliases, and only when the match is a realm
// of some kind that existed while the map was drawing that name. That overlap is what tells
// a realm from a namesake: the map's Illinois (1500-1800) is a people and the US state
// begins in 1818, so it is left out, while the map's France reaches 2012 and so does the
// country, which is the same France a reader wants at 1700. Names that match nothing are
// left out, and the app falls back to its checked search for those.
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const BORDERS = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'borders')
const OUT = join(BORDERS, 'realms.json')
// Wikidata truncates a long answer rather than refusing it, so ask in small pieces.
const BATCH = 25

// What a realm can be: a state (and so an empire, kingdom or republic, through P279*), a
// country, a historical country, or a people. Anything else is not what the map is drawing.
const CLASSES = ['Q7275', 'Q6256', 'Q3024240', 'Q41710', 'Q2472587', 'Q133311']

const sparql = async (query, tries = 4) => {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(
        `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(query)}`,
        {
          headers: {
            Accept: 'application/sparql-results+json',
            'User-Agent': 'timeatlas/0.1 (crosswalk build)',
          },
        },
      )
      if (!res.ok) throw new Error(`wikidata ${res.status}`)
      const body = await res.text()
      if (!body.trim()) throw new Error('empty response')
      return JSON.parse(body.replace(/[\u0000-\u001f]/g, ' ')).results.bindings
    } catch (why) {
      if (attempt >= tries) throw why
      console.log(`    retrying (${why.message.slice(0, 90).replace(/\s+/g, ' ')})`)
      await new Promise((go) => setTimeout(go, attempt * 6000))
    }
  }
}

const yearOf = (iso) => (iso ? Number(/^([+-]?\d+)/.exec(iso)[1]) : undefined)
const quote = (s) => `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"@en`

const names = JSON.parse(readFileSync(join(BORDERS, 'names.json'), 'utf8'))
// A label with a line break or a quote cannot be asked for safely, and there are none.
const askable = names.filter((n) => /^[^\n\r"\\]+$/.test(n.name))
const found = new Map()
const ambiguous = []

for (let i = 0; i < askable.length; i += BATCH) {
  const slice = askable.slice(i, i + BATCH)
  const rows = await sparql(`
    SELECT ?name ?e ?links ?start ?end WHERE {
      VALUES ?name { ${slice.map((n) => quote(n.name)).join(' ')} }
      VALUES ?class { ${CLASSES.map((c) => `wd:${c}`).join(' ')} }
      ?e rdfs:label|skos:altLabel ?name ; wdt:P31/wdt:P279* ?class ; wikibase:sitelinks ?links .
      OPTIONAL { ?e wdt:P571 ?start }
      OPTIONAL { ?e wdt:P576 ?end }
    }`)

  const byName = new Map()
  for (const r of rows) {
    const list = byName.get(r.name.value) ?? new Map()
    const qid = r.e.value.split('/').pop()
    // An entity can claim several inceptions (France has both 843 and 1792). Widest wins:
    // the span it could have existed in at all.
    const c = list.get(qid) ?? { qid, links: Number(r.links.value), from: undefined, to: undefined }
    const from = yearOf(r.start?.value)
    const to = yearOf(r.end?.value)
    if (from !== undefined) c.from = Math.min(c.from ?? from, from)
    if (to !== undefined) c.to = Math.max(c.to ?? to, to)
    list.set(qid, c)
    byName.set(r.name.value, list)
  }

  for (const { name, years } of slice) {
    const all = [...(byName.get(name) ?? new Map()).values()]
    // Several entities share a label ("Spain" has dozens, and an obscure one can carry the
    // name as an alias). The one the world writes about most is the one a reader means; a
    // tie is no answer at all, so it is left out.
    all.sort((a, b) => b.links - a.links)
    if (all.length > 1 && all[0].links === all[1].links) {
      ambiguous.push(name)
      continue
    }
    const best = all[0]
    // It has to be able to be this realm in at least one year the map draws the name,
    // or it is a different thing that happens to share the name.
    // shortcut: an entity that covers only part of those years still answers for all of
    // them — the map's Tibet gets the 1912-1959 republic. Revisit if a name's eras need
    // separate articles.
    if (!best || !years.some((y) => (best.from ?? -Infinity) <= y && y <= (best.to ?? Infinity)))
      continue
    found.set(name, best.qid)
  }
  console.log(`  ${Math.min(i + BATCH, askable.length)}/${askable.length} names, ${found.size} matched`)
}

// A check on the rules above, not on Wikidata: these are the cases that drove them.
// Illinois must stay out — the state begins in 1818 and the map draws the name from 1500.
const expected = { 'Ottoman Empire': 'Q12560', France: 'Q142', Teton: 'Q333049', Illinois: null }
const wrong = Object.entries(expected).filter(
  ([name, want]) => (found.get(name) ?? null) !== want,
)
if (wrong.length) {
  console.error('rules changed: ' + wrong.map(([n, w]) => `${n} wanted ${w}, got ${found.get(n) ?? 'nothing'}`).join('; '))
  process.exitCode = 1
}

const table = Object.fromEntries([...found].sort(([a], [b]) => a.localeCompare(b)))
writeFileSync(OUT, JSON.stringify(table, null, 0))
console.log(
  `realms.json: ${found.size} of ${names.length} names matched ` +
    `(${ambiguous.length} left out as ties, ${names.length - askable.length} unaskable)`,
)
