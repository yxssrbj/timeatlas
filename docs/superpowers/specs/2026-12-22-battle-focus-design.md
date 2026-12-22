# Battle focus: pick one battle out of a war's line

## Why

A long war's line crosses the whole map, and nothing on it can be singled out or asked about.
Selecting a war should let you point at one battle, have the rest fade, and read what happened.

## What you see

- Choosing a war draws its whole line at once and keeps it still. Hovering a war in the list
  still previews it as an animation, and "Play the campaign" still narrates it.
- Hovering a battle, or the stretch of line leading to it, fades everything else and shows its
  name, date and result. Clicking keeps it and opens its card in the side panel.
- The card: dates, the two sides, the result, commanders and losses where known, and
  Wikipedia's summary. Previous and next step through the war; closing it returns to the war.

## Decisions

- **The line stays one line in date order** (picked over breaking it where battles are far
  apart, and over showing no line until you hover). Fading is what makes it readable.
- **Each war's 12 battles are the most famous**, by how many Wikipedias cover them. Size was
  used before, but only 8 of WWII's 241 dated battles have one, so it picked the earliest.
- **Battles with a start and end date are imported too.** Only single-day ones were, which left
  out about 1,630, Stalingrad among them.
- **Facts are saved at build time** from Wikipedia's fact boxes, which had both sides and a
  result for about 90% of a 100-battle sample. Wikidata had a winner for none.
- **No attacker is named.** No source records it, so the card says "A vs B" and leaves how it
  began to the article's text. A fact the box doesn't state plainly is left out, not guessed.
  A list of sides we had to cut or couldn't fully read ends in "others".
- **The line has no attacker and no retreats either.** It used to set out from the nearest side
  that didn't own the first battlefield, which had Finland attacking in the Winter War. It now
  starts at the first battle, in one colour, so wars with no matched country get a line too.
- **A side lights a country only on its exact name or a hand-checked one** (`src/sides.ts`).
  Matching on shared words lit Somalia for "African Union Mission to Somalia". Matching through
  Chronas rulers was measured and turned down: it reads identity off overlapping land.
- **Nothing is called "verified"**: the facts are read automatically, so we name the source.
- **Where Wikidata and Wikipedia date a battle differently, the card gives both.** They differ for
  1,086 of the 5,597 battles with facts. Many are exactly 10 or 11 days apart, the gap between
  the old calendar and ours, and the card says when that is so. The line is ordered by Wikidata's.
