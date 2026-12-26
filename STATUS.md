# Status

- **Map performance (2026-12-24):** zoom and drag no longer re-project the
  realms each frame. On a 4x slower CPU, p95 frame time went from 48ms to
  8ms. Check with `npm run preview` then `npm run bench:map`.
- **Year slider (2026-12-24):** borders for each surveyed year are prepared
  in a Web Worker (`src/survey.worker.ts`) and the neighbouring years are
  prefetched. Worst frame while dragging (CPU 4x slower): 278ms -> 76ms.
- **Safari smoothness (2026-12-24):** grain is a cached CSS background, the
  era fade is skipped while dragging, and per-year marks (labels, battles,
  glows) live in their own SVG layer. `npm run bench:map` now runs WebKit at
  Retina with every layer on. Pan/zoom pass; the slider still drops a frame
  at most survey-year switches (next: zoom-based border detail).
- **GPU base map (2026-12-25):** sea, realms, provinces, coasts and relief
  draw with deck.gl (`src/BaseMap.tsx`); the SVG keeps only per-year marks.
  `npm run e2e:map` passes 10/10. Parked: a rare 70-160ms freeze on far
  slider jumps. JS stays under 25ms per jump; deck's widget manager forces
  a page layout each redraw (`getCanvasBounds`). Re-bench when idle.
- **Province names (2026-12-25):** with Provinces on, names appear once a
  province is big enough on screen; country names always win. Label
  widths are now measured (small caps ran up to 47% past the old guess).
  Names pick dark or light text from the colour beneath them (province
  over realm, darkened by the paper rim); the paper grain now sits under
  the marks layer, so no label is grained. `e2e:map` checks contrast on
  real pixels.
  Names are semibold and grow with their province on screen (11-18px).
- **Country names (2026-12-25):** shown only where they fit inside the
  country (`roomFor` in `src/survey.ts` finds the roomiest spot, once per
  name and survey). Regular small caps, 9.5-15px, thin outline. Long
  names break onto two lines when one won't fit. About 16 names at
  world zoom in 1700; more appear on zooming. `e2e:map` 18/18
  at Retina density. Open: names can sit under the toolbar.
- **Timeline (2026-12-25):** the slider is drawn as "Pulse"
  (`src/Timeline.tsx`, `src/timeline.ts`): battles per year up (square
  root scale), wars underway down, each era in its accent. A real range
  input lies over it unseen. Full width, `--dock` tall; the map ends
  where it starts and lets Antarctica run off the edge. `e2e:map` 20/20.
  Counts are Wikidata's, so they lean European and North American.
- **Province accuracy (2026-12-25):** every shape of a name now gets its
  owner (63 had none). The maps of 1994 and 2012 use Natural Earth's real
  provinces (`npm run regions`), with their country borders redrawn along
  them; 19 small countries joined the 2012 map. On 1914-1960, 291 owners
  are corrected from sourced entries (`scripts/correct-rulers.mjs`).
  Tests: `src/provinces.test.ts`. Province shapes stay on the GPU, so a
  new year only sends colours. `e2e:map` 20/20.
  Left: 1500-1880 owners that differ from our borders; wartime
  occupation (1914, 1945) and disputed land are as Chronas has them;
  Kosovo is drawn in Serbia in 2012; 1994 shows today's provinces.
- **Launch fixes (2026-12-25):** shared links show a title, text and
  picture (`public/og.jpg`, redrawn by `scripts/build-og.mjs`). Land
  the source leaves blank reads "No borders recorded", not "Unclaimed".
  Phones open on Europe, Africa and India with country names; the search
  box no longer covers an open panel's close button. `e2e:map` 22/22.
- **Narration (2026-12-26):** all 480 wars with dated battles have a
  recorded voice: 3,079 clips, 12.9 hours, 203 MB. They live in the
  public repo `yxssrbj/timeatlas-audio`, cloned next to this one and
  served by GitHub Pages; `RECORDINGS` in `src/narration.ts` is the
  address. `npm run narration` writes there. `e2e:map` 23/23.
- **Launch clip:** `node scripts/build-clip.mjs <file.mp4>` films the
  years 1500-2026, 20 s at 1080p, silent. It is `docs/timeatlas.mp4`;
  the README shows `docs/timeatlas.webp`, since GitHub plays no video there.
- **Visitor count (2026-12-26):** Vercel Web Analytics, a script tag added
  only to builds made on Vercel (`vite.config.ts`). `e2e:map` checks it
  when pointed at the live site.
- **Security headers (2026-12-26):** `vercel.json` lets the page load only
  from itself, Wikipedia, Wikidata, Wikimedia and the audio repo. A new
  outside service must be added there. `e2e:map` checks it when live.
