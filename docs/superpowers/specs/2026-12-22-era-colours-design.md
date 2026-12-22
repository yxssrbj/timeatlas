# Era colours: the map looks like the age you are in

## Why

Dragging the slider across 500 years changed the borders but never the mood. Shifting the
colours lets you feel which age you have reached before you read the year.

## Goals

- Five looks, chosen by the year on the slider: Age of sail (1500), Enlightenment (1700), Age
  of steam (1800), Age of electricity (1880), Space and computers (1945). Each starts in the
  year given and lasts until the next.
- The land, sea, coast, labels and boxes change together, with a short fade.
- The era's name sits under the big year in the corner.
- A realm keeps its own hue; an era only tints it. Neighbours stay easy to tell apart.
- Text stays readable in every era (contrast of at least 4.5 to 1).

## Non-goals

- **No inventions yet.** The demo pinned 15, all from Europe, the US or the Soviet Union, with
  places filled in from memory. They wait for a fairer list with every date and place sourced.
- The era names and years are our own choice of common labels, not data. Nothing in the app
  claims a country "was in" an era.

## Approaches considered

1. **One set of pigments, tinted per era in CSS.** *Picked*: a realm keeps its hue across
   eras, and a new era is one block of colours.
2. Ten hand-picked realm colours per era. Rejected: 50 colours to keep apart by eye.
3. A colour filter over the whole map. Rejected: it also shifts the red of wars and the gold
   of gained land, which carry meaning.

## How it is built

- `src/look.ts`: `ERAS` and `eraOf(year)`.
- `src/App.tsx` puts the era's id on the page as `data-era`.
- `src/theme.css` holds one block per era. Realm hues are worked out from the pigments and
  that era's tint. The colours are registered with `@property`, so they fade in one place.
- Red for war, gold for gained land and the war line, and green/red for change stay fixed.
- With reduced motion on, the colours switch without a fade.
