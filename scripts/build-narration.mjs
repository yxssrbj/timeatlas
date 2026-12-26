// Records the war replays' narration ahead of time: for each war with dated battles, the
// opening of its Wikipedia article and the first sentence about each battle on its arrow,
// read by Kokoro (an open neural voice that runs on this machine) and written as
//   ../timeatlas-audio/<war>/script.json   what is said, for the captions
//   ../timeatlas-audio/<war>/<line>.m4a    intro.m4a, then one file per battle id
// The page plays these when they exist and falls back to the browser's voice when not.
//   npm run narration [-- <war ids, default every war>]
// Wars already recorded are skipped; delete a war's folder to record it again.
//
// shortcut: macOS only (afconvert encodes the audio); elsewhere swap in ffmpeg.
// shortcut: kokoro-js (~400 MB with its model runtime) is installed only for this run
// (npm i --no-save), so a plain clone never downloads it.
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { KokoroTTS } from 'kokoro-js'
import { campaign } from '../src/theatre.ts'
import { VOICE, battleLine, breaths, warLine } from '../src/narration.ts'
import { loadSummaries } from '../src/wikidata.ts'

const only = new Set(process.argv.slice(2))
const root = new URL('..', import.meta.url).pathname
// The audio's own repository, cloned next to this one; the page reads it from RECORDINGS.
const out = join(root, '../timeatlas-audio')
if (!existsSync(out)) throw new Error(`clone https://github.com/yxssrbj/timeatlas-audio to ${out} first`)

// The page's lookups treat a refusal as "no article", which here would record a bare name for
// good; so wait out Wikimedia's rate limit, and stop on anything else.
const plainFetch = globalThis.fetch
async function patientFetch(url, init = {}) {
  for (let tries = 1; ; tries++) {
    const res = await plainFetch(url, {
      ...init,
      headers: { ...init.headers, 'User-Agent': 'narration-build/0.1' },
      signal: AbortSignal.timeout(30000),
    })
    if (res.ok) return res
    if (res.status !== 429 || tries === 20) throw new Error(`${res.status} from ${new URL(url).hostname}`)
    await new Promise((go) => setTimeout(go, (Number(res.headers.get('retry-after')) || 5) * 1000))
  }
}

const { battles, wars } = JSON.parse(readFileSync(join(root, 'public/conflicts.json'), 'utf8'))
const queue = wars
  .map((war) => ({ war, stops: campaign(battles, war.id) }))
  .filter(({ stops }) => stops.length)
  .sort((a, b) => b.stops.length - a.stops.length)
  .filter(({ war }) => !only.size || only.has(war.id))

const recorded = (id) => existsSync(join(out, id, 'script.json'))
// Wikimedia allows about ten calls a minute, so what is read is kept: a rerun, or several runs
// side by side, need not ask again. Null means there is nothing to read.
const kept = join(root, 'node_modules/.cache/narration-texts.json')
mkdirSync(dirname(kept), { recursive: true })
const summaries = new Map(existsSync(kept) ? Object.entries(JSON.parse(readFileSync(kept, 'utf8'))) : [])
globalThis.fetch = patientFetch
const ids = [...new Set(queue.filter(({ war }) => !recorded(war.id)).flatMap(({ war, stops }) => [war.id, ...stops.map((s) => s.id)]))]
  .filter((id) => !summaries.has(id))
for (let i = 0; i < ids.length; i += 20) {
  const batch = ids.slice(i, i + 20)
  // Asks for more sentences than are read: Wikipedia counts "St." and "U.S." as endings.
  const found = await loadSummaries(batch, 6)
  for (const id of batch) summaries.set(id, found.get(id) ?? null)
  writeFileSync(kept, JSON.stringify(Object.fromEntries(summaries)))
  console.log(`read ${Math.min(i + 20, ids.length)}/${ids.length} articles`)
}
// The model downloads with its own requests, some of which are meant to fail.
globalThis.fetch = plainFetch

const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'q8', device: 'cpu' })

// Kokoro drops whatever is past its limit without a word; better to stop than ship half a line.
const speak = tts.generate_from_ids.bind(tts)
tts.generate_from_ids = (ids, how) => {
  if (ids.dims.at(-1) >= 510) throw new Error('a line is too long for the voice: shorten breaths()')
  return speak(ids, how)
}

// A battle can belong to several wars; its line is spoken once and copied.
const spoken = new Map()
async function record(text, file) {
  if (spoken.has(text)) return copyFileSync(spoken.get(text), `${file}.m4a`)
  const wav = `${file}.wav`
  const takes = []
  for (const part of breaths(text)) takes.push(await tts.generate(part, { voice: VOICE }))
  const [whole] = takes
  whole.audio = Float32Array.from(takes.flatMap((take) => [...take.audio]))
  await whole.save(wav)
  // Speech needs little: 32 kbit/s mono AAC keeps a war to a few hundred kilobytes.
  execFileSync('afconvert', ['-f', 'm4af', '-d', 'aac', '-b', '32000', wav, `${file}.m4a`])
  rmSync(wav)
  spoken.set(text, `${file}.m4a`)
}

let done = 0
for (const { war, stops } of queue) {
  const dir = join(out, war.id)
  if (recorded(war.id)) continue
  mkdirSync(dir, { recursive: true })
  const intro = warLine(war.name, summaries.get(war.id) ?? undefined)
  const lines = {}
  for (const stop of stops) lines[stop.id] = battleLine(stop.name, summaries.get(stop.id) ?? undefined)
  await record(intro, join(dir, 'intro'))
  for (const [id, line] of Object.entries(lines)) await record(line, join(dir, id))
  // Written last, so a run cut short records this war again next time.
  writeFileSync(join(dir, 'script.json'), JSON.stringify({ intro, battles: lines }, null, 1))
  console.log(`${++done}/${queue.length} ${war.name} (${stops.length} battles)`)
}

// Self-check: every line in every script has its recording.
for (const { war } of queue) {
  const dir = join(out, war.id)
  if (!recorded(war.id)) continue
  const script = JSON.parse(readFileSync(join(dir, 'script.json'), 'utf8'))
  const names = ['intro', ...Object.keys(script.battles)]
  for (const name of names)
    if (!existsSync(join(dir, `${name}.m4a`))) throw new Error(`${war.name}: no recording for ${name}`)
}
console.log(`narration for ${queue.length} wars → ${out}`)
