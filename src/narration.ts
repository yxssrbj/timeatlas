/** What the narrator says: Wikipedia's own opening lines, tidied for a voice. Shared by the
 *  page and scripts/build-narration.mjs, so a recording and its caption always match. */

/** Said in full: a voice reads "Brig. Gen." as spelled, and the full stop ends the sentence. */
const IN_FULL: Record<string, string> = {
  St: 'Saint', Mt: 'Mount', Ft: 'Fort', Gen: 'General', Brig: 'Brigadier', Maj: 'Major',
  Col: 'Colonel', Lt: 'Lieutenant', Capt: 'Captain', Adm: 'Admiral',
}

/** An initial, not an end. "World War I." and "George V." do end sentences. */
const INITIAL = /\b[A-HJ-UW-Z]\.$/

function withoutBrackets(text: string): string {
  const less = text.replace(/\s*[([（][^()[\]（）]*[)\]）]\s*/g, ' ')
  // Taking out an inner pair can leave an outer one; an unpaired bracket is just dropped.
  return less === text ? text.replace(/[()[\]（）]/g, '') : withoutBrackets(less)
}

/** The first `n` sentences, without the brackets (pronunciations, other names) and the
 *  interlanguage markers ("Valutino[ru]") that a voice would read out. */
export function opening(text: string | undefined, n: number): string {
  if (!text) return ''
  const unclosed = text.split('(').length > text.split(')').length
  // "(Brazil and (Uruguay) won": the one closing bracket is taken to close both.
  const plain = withoutBrackets(unclosed ? text.replace(/\([^()]*\([^()]*\)/, ' ') : text)
    .replace(/\s+/g, ' ')
    .replace(/ (?=[,.;:])/g, '')
    .replace(/,{2,}/g, ',')
    .replace(/(?<=\d)[–-](?=\d)/g, ' to ')
    .replace(/\b([A-Z][a-z]+)\.(?= |$)/g, (whole, short) => IN_FULL[short] ?? whole)
    .trim()
  const sentences: string[] = []
  for (const piece of plain.split(/(?<=[.!?])\s+(?=[A-Z])/)) {
    if (INITIAL.test(sentences.at(-1) ?? '')) sentences.push(`${sentences.pop()} ${piece}`)
    else sentences.push(piece)
  }
  const kept = sentences.slice(0, n)
  // Wikipedia counts sentences by their full stops, so the last can be cut at "the U.S."
  if (INITIAL.test(kept.at(-1)!) || /[,:]$/.test(kept.at(-1)!)) kept.pop()
  return kept.join(' ')
}

/** Wikidata's labels ("1680–1681 naval war") are no sentences: the name introduces them. */
const introduced = (name: string, line: string) =>
  /[.!?]["”']?$/.test(line) ? line : `${opening(name, 1)}: ${line}.`

/** A war's opening line. */
export function warLine(name: string, summary: string | undefined): string {
  const line = opening(summary, 2)
  return line ? introduced(name, line) : `${opening(name, 1)}.`
}

/** A battle's line. Where Wikipedia has only a label ("1812 series of battles"), the
 *  battle's name says more. */
export function battleLine(name: string, summary: string | undefined): string {
  const line = opening(summary, 1)
  return line.split(' ').length < 6 ? `${opening(name, 1)}.` : introduced(name, line)
}

/** A line in pieces of at most 300 letters, broken after a sentence, else a comma, else a
 *  word: Kokoro silently drops what goes past about 500 sounds. */
export function breaths(line: string): string[] {
  const parts: string[] = []
  let rest = line
  while (rest.length > 300) {
    const head = rest.slice(0, 301)
    const at = [/^.*[.!?](?= )/, /^.*[,;:](?= )/, /^.*(?= )/].map((r) => head.match(r)?.[0].length).find(Boolean) ?? 300
    parts.push(rest.slice(0, at))
    rest = rest.slice(at).trimStart()
  }
  return [...parts, rest]
}

/** Kokoro's voice for the narrator: George, British. Used live in development and for the
 *  recordings a deployed site plays. */
export const VOICE = 'bm_george'

/** Where the development server speaks a line with Kokoro (vite.config.ts). */
export const LIVE_VOICE = '/__voice'

/** Where the recordings live: a repository of their own, so 200 MB of audio stays out of this
 *  one. Any host will do that lets other sites read script.json (CORS). */
export const RECORDINGS = 'https://yxssrbj.github.io/timeatlas-audio'

/** A war's recorded narration, written by scripts/build-narration.mjs next to its audio. */
export type Script = { intro: string; battles: Record<string, string> }
