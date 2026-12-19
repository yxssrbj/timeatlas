/** What the narrator says: Wikipedia's own opening lines, tidied for a voice. Shared by the
 *  page and scripts/build-narration.mjs, so a recording and its caption always match. */

/** The first `n` sentences, without the brackets (pronunciations, other names) and the
 *  interlanguage markers ("Valutino[ru]") that a voice would read out. */
export function opening(text: string | undefined, n: number): string {
  if (!text) return ''
  const plain = text
    .replace(/\s*\([^()]*\)/g, '')
    .replace(/\[[a-z]{2,3}\]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  return plain.split(/(?<=[.!?])\s+(?=[A-Z])/).slice(0, n).join(' ')
}

/** A battle's line. Where Wikipedia has only a label ("1812 series of battles"), the
 *  battle's name says more. */
export function battleLine(name: string, summary: string | undefined): string {
  const line = opening(summary, 1)
  return line.split(' ').length < 6 ? `${opening(name, 1)}.` : line
}

/** Kokoro's voice for the narrator: George, British. Used live in development and for the
 *  recordings a deployed site plays. */
export const VOICE = 'bm_george'

/** Where the development server speaks a line with Kokoro (vite.config.ts). */
export const LIVE_VOICE = '/__voice'

/** A war's recorded narration, written by scripts/build-narration.mjs next to its audio. */
export type Script = { intro: string; battles: Record<string, string> }
