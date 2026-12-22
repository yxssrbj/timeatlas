// Builds public/conflicts.json: battles with a place and a date, and the wars they belong
// to, so the map can show what was being fought in any year without a query at runtime.
//
// Battles come from Wikidata. Wars come from Wikidata too, but it records belligerents for
// only about half of them, so the Correlates of War inter-state series (1816–2007) fills
// that stretch in. Every entry says which source it came from.
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'conflicts.json')
const FROM = 1500
const TO = 2020
const COW = 'https://correlatesofwar.org/wp-content/uploads/Inter-StateWarData_v4.0.csv'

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

const yearOf = (iso) => (iso ? Number(/^(-?\d+)/.exec(iso)[1]) : undefined)
const qidOf = (uri) => uri.split('/').pop()
const slice = (step) => {
  const out = []
  for (let a = FROM; a <= TO; a += step) out.push([a, Math.min(a + step - 1, TO)])
  return out
}

async function battles() {
  const found = new Map()
  // A long battle has a start and an end where a short one has a single date: Stalingrad has
  // no "point in time" at all. The start comes first, since that is where it joins the line.
  for (const prop of ['P580', 'P585']) for (const [a, b] of slice(25)) {
    const rows = await sparql(`
      SELECT ?b ?bLabel ?date ?prec ?until ?untilPrec ?coord ?links ?of WHERE {
        ?b wdt:P31/wdt:P279* wd:Q178561 ; wdt:${prop} ?date ; wdt:P625 ?coord ; wikibase:sitelinks ?links .
        ?b p:${prop}/psv:${prop} [ wikibase:timePrecision ?prec ] .
        OPTIONAL { ?b p:P582/psv:P582 [ wikibase:timeValue ?until ; wikibase:timePrecision ?untilPrec ] }
        OPTIONAL { ?b wdt:P361+ ?of }
        FILTER(YEAR(?date) >= ${a} && YEAR(?date) <= ${b})
        SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
      }`)
    for (const r of rows) {
      const name = r.bLabel?.value
      const point = /Point\(([-\d.]+) ([-\d.]+)\)/.exec(r.coord.value)
      if (!name || /^Q\d+$/.test(name) || !point) continue
      const qid = qidOf(r.b.value)
      // Which war it belonged to, and when in the year: together these let the map walk a
      // campaign in the order it was actually fought. Wikidata hangs a battle off its
      // campaign or theatre, not the war itself, so the whole part-of chain is followed
      // and trimmed to the wars we keep once those are known.
      const of = r.of ? qidOf(r.of.value) : undefined
      // Wikidata writes a year-only date as 1 January. Keeping that would put the
      // Battle of Smolensk, fought in August, at the head of the 1812 campaign.
      const day = Number(r.prec?.value) >= 11 ? r.date.value.slice(0, 10) : ''
      const end = Number(r.untilPrec?.value) >= 11 ? r.until.value.slice(0, 10) : ''
      const already = found.get(qid)
      if (already) {
        if (!already.day && day) Object.assign(already, { day, year: yearOf(day) })
        if (of && !already.of.includes(of)) already.of.push(of)
        continue
      }
      found.set(qid, {
        id: qid,
        name,
        year: yearOf(r.date.value),
        day,
        ...(end ? { end } : {}),
        of: of ? [of] : [],
        lon: Math.round(Number(point[1]) * 1000) / 1000,
        lat: Math.round(Number(point[2]) * 1000) / 1000,
        // How many Wikipedias (and sister sites) cover it, which is how a long war's few
        // stops are chosen: how many fought is recorded for almost none of them.
        fame: Number(r.links.value),
      })
    }
    console.log(`  battles ${prop} ${a}–${b}: ${rows.length} rows, ${found.size} kept so far`)
  }
  for (const b of found.values()) if (b.end && b.end <= b.day) delete b.end
  // Battles whose day nobody recorded sort after those that have one.
  return [...found.values()].sort(
    (x, y) => (x.day || '9').localeCompare(y.day || '9') || x.year - y.year,
  )
}

async function wikidataWars() {
  const found = new Map()
  for (const [a, b] of slice(25)) {
    const rows = await sparql(`
      SELECT ?w ?wLabel ?start ?end (GROUP_CONCAT(DISTINCT ?side; separator="|") AS ?sides) WHERE {
        ?w wdt:P31/wdt:P279* wd:Q198 ; wdt:P580 ?start .
        FILTER(YEAR(?start) >= ${a} && YEAR(?start) <= ${b})
        OPTIONAL { ?w wdt:P582 ?end }
        OPTIONAL { ?w wdt:P710 ?who . ?who rdfs:label ?side FILTER(LANG(?side) = "en") }
        SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
      } GROUP BY ?w ?wLabel ?start ?end`)
    for (const r of rows) {
      const name = r.wLabel?.value
      if (!name || /^Q\d+$/.test(name)) continue
      const qid = qidOf(r.w.value)
      if (found.has(qid)) continue
      found.set(qid, {
        id: qid,
        name,
        from: yearOf(r.start.value),
        to: yearOf(r.end?.value),
        sides: (r.sides?.value ?? '').split('|').filter(Boolean).slice(0, 12),
        source: 'wikidata',
      })
    }
    console.log(`  wars ${a}–${b}: ${rows.length} rows, ${found.size} kept so far`)
  }
  return [...found.values()]
}

function parseCsv(text) {
  // This file ships with bare carriage returns, not newlines.
  const [head, ...lines] = text.trim().split(/\r\n|\n|\r/)
  const cols = head.split(',')
  return lines.map((line) => Object.fromEntries(line.split(',').map((v, i) => [cols[i], v])))
}

async function cowWars() {
  const res = await fetch(COW, { headers: { 'User-Agent': 'timeatlas/0.1 (build script)' } })
  if (!res.ok) throw new Error(`correlates of war ${res.status}`)
  const byWar = new Map()
  for (const row of parseCsv(await res.text())) {
    const start = Number(row.StartYear1)
    const end = Number(row.EndYear2) > 0 ? Number(row.EndYear2) : Number(row.EndYear1)
    if (!start || start < FROM) continue
    const key = row.WarNum
    if (!byWar.has(key))
      byWar.set(key, {
        id: `cow-${key}`,
        name: `${row.WarName} War`.replace(/ War War$/, ' War'),
        from: start,
        to: end > 0 ? end : undefined,
        sides: [],
        source: 'correlates-of-war',
      })
    const war = byWar.get(key)
    war.from = Math.min(war.from, start)
    if (end > 0) war.to = Math.max(war.to ?? end, end)
    if (row.StateName && !war.sides.includes(row.StateName)) war.sides.push(row.StateName)
  }
  return [...byWar.values()]
}

const plain = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '')

console.log('Wikidata battles and wars, Correlates of War…')
const [fought, wars, cow] = await Promise.all([battles(), wikidataWars(), cowWars()])

// Wikidata first. The war series fills two gaps: wars it doesn't name at all, and wars
// it names but leaves without belligerents — which is most of the point of having it.
const byName = new Map(wars.map((w) => [plain(w.name), w]))
let added = 0
let filled = 0
for (const war of cow) {
  const known = byName.get(plain(war.name))
  if (!known) {
    byName.set(plain(war.name), war)
    wars.push(war)
    added++
  } else if (!known.sides.length && war.sides.length) {
    known.sides = war.sides
    known.source = 'correlates-of-war'
    filled++
  }
}
wars.sort((a, b) => a.from - b.from)

// The part-of chain runs battle -> campaign -> theatre -> war. Only ids the map can look
// up are worth shipping, so every other link is dropped here.
const warIds = new Set(wars.map((w) => w.id))
let attached = 0
for (const battle of fought) {
  battle.of = battle.of.filter((id) => warIds.has(id))
  if (battle.of.length) attached++
}
const fought_in = new Set(fought.flatMap((b) => b.of))

// Self-check: the long battles are in, attached to their war. Stalingrad was missing once.
const stalingrad = fought.find((b) => b.id === 'Q38789')
if (!stalingrad?.day.startsWith('1942') || !stalingrad.of.includes('Q362'))
  throw new Error(`Stalingrad should be a dated battle of WWII, got ${JSON.stringify(stalingrad)}`)

writeFileSync(OUT, JSON.stringify({ battles: fought, wars }))
const named = wars.filter((w) => w.sides.length).length
console.log(
  `conflicts.json: ${fought.length} battles, ${wars.length} wars ` +
    `(${added} added and ${filled} given belligerents by Correlates of War; ` +
    `${named} named in all). ${attached} battles belong to a war we keep, ` +
    `covering ${fought_in.size} wars.`,
)
