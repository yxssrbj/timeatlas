/** Does `hay` contain `needle` as whole words? Plain substring matching is too eager:
 *  "Ottoman Turkish" contains "Oman", and that sent the map to the Persian Gulf. */
export function mentionsWord(needle: string, hay: string): boolean {
  const escaped = needle.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`).test(hay.toLowerCase())
}
