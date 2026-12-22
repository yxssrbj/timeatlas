// Builds public/battle-facts.json: who fought each battle, who won, who led and what it
// cost, by Wikidata id. Read from the fact box of the battle's English Wikipedia article,
// since Wikidata has a winner for almost none of them. Run after build-conflicts.mjs.
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { battleBox, battleFacts, boxDays } from './infobox.mjs'

const pub = join(dirname(fileURLToPath(import.meta.url)), '..', 'public')
const { battles } = JSON.parse(readFileSync(join(pub, 'conflicts.json'), 'utf8'))
const UA = { 'User-Agent': 'timeatlas/0.1 (build script)' }
const wait = (s) => new Promise((go) => setTimeout(go, s * 1000))

async function ask(url, params) {
  for (let attempt = 1; ; attempt++) {
    // POST: fifty article titles can outgrow a URL.
    const res = await fetch(url, {
      method: 'POST',
      headers: UA,
      body: new URLSearchParams({ format: 'json', ...params }),
    }).catch((why) => why)
    if (res.ok) return res.json()
    if (attempt >= 6) throw new Error(`${url}: ${res.status ?? res.message}`)
    // Wikipedia says how long to stay away when it has had enough.
    await wait(Number(res.headers?.get('retry-after')) || attempt * 5)
  }
}
const batches = (all, n) => Array.from({ length: Math.ceil(all.length / n) }, (_, i) => all.slice(i * n, i * n + n))

const titles = new Map()
// The query service, not the API: that one lets fifty ids through at a time, ten times a minute.
for (const ids of batches(battles.map((b) => b.id), 1500)) {
  const query = `SELECT ?b ?title { VALUES ?b { ${ids.map((id) => `wd:${id}`).join(' ')} } ?page schema:about ?b; schema:isPartOf <https://en.wikipedia.org/>; schema:name ?title }`
  const { results } = await ask('https://query.wikidata.org/sparql', { query })
  for (const row of results.bindings) titles.set(row.title.value, row.b.value.split('/').pop())
}
console.log(`${titles.size} of ${battles.length} battles have an English article`)

const dated = new Map(battles.map((b) => [b.id, b]))
const facts = {}
const unknown = new Map()
const seen = new Set()
let done = 0
for (const some of batches([...titles.keys()], 50)) {
  let more = {}
  do {
    const reply = await ask('https://en.wikipedia.org/w/api.php', { action: 'query', formatversion: '2', prop: 'revisions', rvprop: 'content', rvslots: 'main', rvsection: '0', titles: some.join('|'), ...more })
    for (const page of reply.query.pages) {
      const text = page.revisions?.[0]?.slots?.main?.content
      if (text === undefined) continue
      seen.add(page.title)
      const id = titles.get(page.title)
      const found = battleFacts(text, unknown)
      if (!found) continue
      // Neither source is always right about the day, so where they differ the card gives both.
      const when = boxDays(battleBox(text).date)
      const { day, end } = dated.get(id)
      if (when && when.join() !== [day, end].filter(Boolean).join()) found.when = when
      facts[id] = found
    }
    more = reply.continue
  } while (more)
  done += some.length
  if (done % 1000 < 50) console.log(`  ${done} read, ${Object.keys(facts).length} with facts`)
  await wait(0.5)
}

const all = Object.values(facts)
if (facts.Q38789?.result !== 'Soviet victory') throw new Error(`Stalingrad reads wrong: ${JSON.stringify(facts.Q38789)}`)
if (seen.size < titles.size * 0.98) throw new Error(`only ${seen.size} of ${titles.size} articles came back`)
writeFileSync(join(pub, 'battle-facts.json'), JSON.stringify(facts))
console.log(`battle-facts.json: ${all.length} battles; ${all.filter((f) => f.result).length} with a result, ${all.filter((f) => f.led).length} with commanders, ${all.filter((f) => f.lost).length} with losses, ${all.filter((f) => f.when).length} dated differently by Wikidata`)
console.log('templates not understood:', [...unknown].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([n, c]) => `${n} ${c}`).join(', '))
