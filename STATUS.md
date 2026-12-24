# Status

- **Map performance (2026-12-24):** zoom and drag no longer re-project the
  realms each frame. On a 4x slower CPU, p95 frame time went from 48ms to
  8ms. Check with `npm run preview` then `npm run bench:map`.
- **Year slider (2026-12-24):** borders for each surveyed year are prepared
  in a Web Worker (`src/survey.worker.ts`) and the neighbouring years are
  prefetched. Worst frame while dragging (CPU 4x slower): 278ms -> 76ms.
- **Open:** deploy a public build (record narration first); launch clip
  and OG preview image.
