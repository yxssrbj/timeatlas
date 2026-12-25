import type { Conflicts } from './conflicts.ts'

/** Battles fought and wars underway in each year from `first` to `last`. */
export function pulseOf({ battles, wars }: Conflicts, first: number, last: number) {
  const pulse = { battles: Array<number>(last - first + 1).fill(0), wars: Array<number>(last - first + 1).fill(0) }
  for (const { year } of battles) if (year >= first && year <= last) pulse.battles[year - first]++
  for (const { from, to = from } of wars)
    for (let y = Math.max(first, from); y <= Math.min(last, to); y++) pulse.wars[y - first]++
  return pulse
}

/** The war most of a year's battles belong to. Longer than a lifetime, it's an umbrella
 *  entry like the Ottoman wars in Europe, which says little about any one year. */
export function mainWar({ battles, wars }: Conflicts, year: number): string | undefined {
  const count = new Map<string, number>()
  for (const b of battles) if (b.year === year) for (const id of b.of) count.set(id, (count.get(id) ?? 0) + 1)
  return wars
    .filter((w) => count.has(w.id) && w.from <= year && year <= (w.to ?? w.from) && (w.to ?? w.from) - w.from < 82)
    .sort((a, b) => count.get(b.id)! - count.get(a.id)!)[0]?.name
}

/** The peaks worth naming, and which side of the year the name goes when two are close.
 *  `major` ones stay when the window is narrow. */
export const PEAKS: { name: string; year: number; side?: 'before' | 'after'; major?: boolean }[] = [
  { name: 'Thirty Years’ War', year: 1643, major: true },
  { name: 'Spanish Succession', year: 1706 },
  { name: 'Seven Years’ War', year: 1759 },
  { name: 'Napoleonic Wars', year: 1806, major: true },
  { name: 'American Civil War', year: 1863 },
  { name: 'World War I', year: 1916, side: 'before' },
  { name: 'World War II', year: 1944, side: 'after', major: true },
  { name: 'Arab Spring', year: 2012, side: 'before' },
]
