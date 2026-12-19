// Records the war replays' narration ahead of time: for each war with dated battles, the
// opening of its Wikipedia article and the first sentence about each battle on its arrow,
// read by Kokoro (an open neural voice that runs on this machine) and written as
//   public/narration/<war>/script.json   what is said, for the captions
//   public/narration/<war>/<line>.m4a    intro.m4a, then one file per battle id
// The page plays these when they exist and falls back to the browser's voice when not.
//   npm run narration [-- <how many wars, most battles first, default 50> [war ids to add]]
// Wars already recorded are skipped; delete a war's folder to record it again.
//
// shortcut: macOS only (afconvert encodes the audio); elsewhere swap in ffmpeg.
// shortcut: kokoro-js (~400 MB with its model runtime) is installed only for this run
// (npm i --no-save), so a plain clone never downloads it.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { KokoroTTS } from 'kokoro-js'
import { campaign } from '../src/theatre.ts'
import { VOICE, battleLine, opening } from '../src/narration.ts'
import { loadSummary } from '../src/wikidata.ts'

const wanted = Number(process.argv[2] ?? 50)
// "Most battles" misses famous short wars: 1812 has nine dated battles, the top fifty twelve.
const extra = new Set(process.argv.slice(3))
const root = new URL('..', import.meta.url).pathname
const out = join(root, 'public/narration')

// Wikimedia asks scripts to say who they are; the page's code doesn't set this.
const plainFetch = globalThis.fetch
globalThis.fetch = (url, init = {}) =>
  plainFetch(url, { ...init, headers: { ...init.headers, 'User-Agent': 'timeatlas/0.1 (narration build)' } })

const { battles, wars } = JSON.parse(readFileSync(join(root, 'public/conflicts.json'), 'utf8'))
const queue = wars
  .map((war) => ({ war, stops: campaign(battles, war.id) }))
  .filter(({ stops }) => stops.length)
  .sort((a, b) => b.stops.length - a.stops.length)
  .filter(({ war }, i) => i < wanted || extra.has(war.id))

const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'q8', device: 'cpu' })

async function record(text, file) {
  const wav = `${file}.wav`
  await (await tts.generate(text, { voice: VOICE })).save(wav)
  // Speech needs little: 40 kbit/s mono AAC keeps a war to a few hundred kilobytes.
  execFileSync('afconvert', ['-f', 'm4af', '-d', 'aac', '-b', '40000', wav, `${file}.m4a`])
  rmSync(wav)
}

let done = 0
for (const { war, stops } of queue) {
  const dir = join(out, war.id)
  if (existsSync(join(dir, 'script.json'))) continue
  mkdirSync(dir, { recursive: true })
  const intro = opening(await loadSummary(war.id), 2)
  const lines = {}
  for (const stop of stops) lines[stop.id] = battleLine(stop.name, await loadSummary(stop.id))
  // A war with no words at all has nothing to record.
  if (!intro && Object.values(lines).every((l) => !l)) continue
  if (intro) await record(intro, join(dir, 'intro'))
  for (const [id, line] of Object.entries(lines)) await record(line, join(dir, id))
  // Written last, so a run cut short records this war again next time.
  writeFileSync(join(dir, 'script.json'), JSON.stringify({ intro, battles: lines }, null, 1))
  console.log(`${++done}/${queue.length} ${war.name} (${stops.length} battles)`)
}

// Self-check: every line in every script has its recording.
for (const { war } of queue) {
  const dir = join(out, war.id)
  if (!existsSync(join(dir, 'script.json'))) continue
  const script = JSON.parse(readFileSync(join(dir, 'script.json'), 'utf8'))
  const names = [...(script.intro ? ['intro'] : []), ...Object.keys(script.battles)]
  for (const name of names)
    if (!existsSync(join(dir, `${name}.m4a`))) throw new Error(`${war.name}: no recording for ${name}`)
}
console.log(`narration for ${queue.length} wars → ${out}`)
