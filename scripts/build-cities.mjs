// Builds public/cities.json: the cities that were somebody's capital, with where they are
// and when they were founded, so the map can name the places a campaign passed through.
//
// Capitals rather than big cities: a list ranked by today's population is a list of modern
// cities, and this is a historical atlas. "Capital of" carries Babylon and Vilnius as
// readily as London.
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'cities.json')

const wait = (ms) => new Promise((go) => setTimeout(go, ms))

// The public endpoint sheds load by cutting a response short, so each slice gets a few goes.
const sparql = async (query, tries = 4) => {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(
        `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(query)}`,
        {
          headers: {
            Accept: 'application/sparql-results+json',
            'User-Agent': 'timeatlas/0.1 (build script)',
          },
        },
      )
      if (!res.ok) throw new Error(`wikidata ${res.status}`)
      const body = await res.text()
      if (!body.trim()) throw new Error('empty response')
      // Some labels come back with a raw newline or tab inside the string, which is not
      // legal JSON. Outside a string these characters are only whitespace, so turning
      // them all into spaces fixes the response without touching any value.
      return JSON.parse(body.replace(/[\u0000-\u001f]/g, ' ')).results.bindings
    } catch (why) {
      if (attempt >= tries) throw why
      console.log(`    retrying (${why.message})`)
      await wait(attempt * 6000)
    }
  }
}

const qidOf = (url) => url.split('/').pop()
const yearOf = (iso) => (iso?.startsWith('-') ? -Number(iso.slice(1, 5)) : Number(iso?.slice(0, 4)))

const found = new Map()

// Capitals of states, which is about 1,200 places — every capital of anything, parish
// councils included, is tens of thousands and would bury the map.
const rows = await sparql(`
  SELECT ?c ?cLabel ?coord ?start ?end ?pop WHERE {
    ?c wdt:P1376 ?of ; wdt:P625 ?coord .
    ?of wdt:P31/wdt:P279* wd:Q7275 .
    OPTIONAL { ?c wdt:P571 ?start }
    OPTIONAL { ?c wdt:P576 ?end }
    OPTIONAL { ?c wdt:P1082 ?pop }
    SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
  }`)

for (const r of rows) {
  const name = r.cLabel?.value
  const point = /Point\(([-\d.]+) ([-\d.]+)\)/.exec(r.coord.value)
  if (!name || /^Q\d+$/.test(name) || !point) continue
  const id = qidOf(r.c.value)
  const from = r.start ? yearOf(r.start.value) : undefined
  // When a place ceased to exist, so Babylon is not standing on an 1812 map.
  const to = r.end ? yearOf(r.end.value) : undefined
  const pop = Number(r.pop?.value) || undefined
  const already = found.get(id)
  if (already) {
    if (pop) already.pop = Math.max(already.pop ?? 0, pop)
    continue
  }
  found.set(id, {
    id,
    name,
    lon: Math.round(Number(point[1]) * 1000) / 1000,
    lat: Math.round(Number(point[2]) * 1000) / 1000,
    ...(Number.isFinite(from) ? { from } : {}),
    ...(Number.isFinite(to) ? { to } : {}),
    ...(pop ? { pop } : {}),
  })
}

const cities = [...found.values()].sort((a, b) => (b.pop ?? 0) - (a.pop ?? 0))
writeFileSync(OUT, JSON.stringify(cities))
console.log(
  `cities.json: ${cities.length} capitals, ${cities.filter((c) => c.from).length} founded,` +
    ` ${cities.filter((c) => c.to).length} ended, ${cities.filter((c) => c.pop).length} with people`,
)
