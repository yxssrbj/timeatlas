/** Does `hay` contain `needle` as whole words? Plain substring matching is too eager:
 *  "Ottoman Turkish" contains "Oman", and that sent the map to the Persian Gulf. */
export function mentionsWord(needle: string, hay: string): boolean {
  const escaped = needle.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`).test(hay.toLowerCase())
}

/** Generic in a country's name: true of half the map, so never a match on their own. */
const GENERIC = new Set([
  'empire', 'kingdom', 'republic', 'of', 'the', 'and', 'state', 'states', 'union', 'duchy',
  'grand', 'principality', 'sultanate', 'khanate', 'tsardom', 'emirate', 'dynasty', 'crown',
  'confederation', 'federation', 'holy', 'new', 'great', 'greater', 'upper', 'lower',
  'north', 'south', 'east', 'west', 'first', 'second', 'third',
])

/** The adjective a source uses where the map uses the country: "First French Empire" is
 *  France. Spelled out rather than stemmed, because a stem that carries French to France
 *  also carries Austria to Australia and Niger to Nigeria. */
const SAME: Record<string, string> = {
  french: 'france', spanish: 'spain', polish: 'poland', danish: 'denmark',
  swedish: 'sweden', norwegian: 'norway', british: 'britain', english: 'england',
  scottish: 'scotland', irish: 'ireland', russian: 'russia', prussian: 'prussia',
  austrian: 'austria', german: 'germany', dutch: 'netherlands', belgian: 'belgium',
  italian: 'italy', portuguese: 'portugal', turkish: 'turkey', persian: 'persia',
  egyptian: 'egypt', chinese: 'china', japanese: 'japan', korean: 'korea',
  indian: 'india', mexican: 'mexico', american: 'america', swiss: 'switzerland',
  hungarian: 'hungary', romanian: 'romania', bulgarian: 'bulgaria', serbian: 'serbia',
  greek: 'greece', moroccan: 'morocco', ethiopian: 'ethiopia', afghan: 'afghanistan',
}

const words = (s: string) =>
  (s.toLowerCase().match(/[a-z0-9]+/g) ?? []).map((w) => SAME[w] ?? w)

/** Do two names mean the same country? Sources differ on the full style of a state —
 *  "French Empire" against "French First Empire", "Russia" against "Russian Empire" — so
 *  the shorter name has to be contained in the longer, word for word, and at least one of
 *  those words has to say something. Adjectives are read as their country first, so
 *  "First French Empire" meets "France". */
export function namesMatch(a: string, b: string): boolean {
  const first = words(a)
  const second = words(b)
  if (!first.length || !second.length) return false
  const [short, long] = first.length <= second.length ? [first, second] : [second, first]

  const held = new Set(long)
  return short.every((word) => held.has(word)) && short.some((word) => !GENERIC.has(word))
}
