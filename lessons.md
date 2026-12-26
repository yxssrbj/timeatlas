# Lessons

- **Benchmark map performance in a GPU window, not headless.** Headless
  Chromium paints in software, so paint cost drowns out the JS cost users
  actually feel. `scripts/bench-map.mjs` opens a window and slows the CPU
  4x instead. (2026-12-24)
- **Zoom must not re-render data layers.** d3-zoom fires several events per
  frame; project shapes once per resize, memoise layers, and read the live
  transform from a ref in pointer handlers. (2026-12-24)
- **Survey geometry is projected in unit space.** `src/survey.ts` projects at
  a fixed scale and `fitOf` maps it to the screen with one SVG transform, so
  new surveys and resizes never reproject on the main thread. Anything drawn
  from the sized `projection` must stay consistent with `fitOf`. (2026-12-24)
- **Explain the diagnosis before fixing.** For any problem: say what the
  symptom suggests, where to look and what evidence settles it, and the
  candidate fixes; wait for review, then report findings at each turning
  point before coding. The user is learning the process. (2026-12-24)
- **Set test preconditions, don't toggle them.** The benchmark clicked
  Breakthroughs once assuming it started off; it starts on, so every "all
  layers" run had it off. Assert the state a test depends on. (2026-12-24)
- **In Safari, one SVG repaints as a whole.** Anything that changes per year
  step must live in a separate layer from the coast and borders, or each
  small change repaints all the geometry. (2026-12-24)
- **Bench only on an idle machine.** A loaded machine made every frame
  slow, even pan and zoom that passed before. Close other apps first.
- **Text goes above texture.** The paper grain and rim were drawn over
  every label and read as blur. Overlays that tint the map belong under
  the marks layer. Found by hiding layers one at a time on real pixels.
- **On mid-tone ground, the halo does the work.** No text colour reaches
  4.5:1 on mid-grey; pick the tone from the ground and give it a solid
  outline. Judge it on screenshot pixels, not on CSS values.
- **Fix where a map name sits before styling it.** Bigger, bolder names
  with thick outlines looked ugly; names that fit inside their country
  read fine small and thin. Average the tone over spots along the name.
- **Measure contrast at Retina density.** At 1x, thin outlines score far
  lower than the user sees, which pushed the outline too thick.
- **Start `waitForResponse` before the click.** Started after, it missed
  the file and cost every bench run 60 silent seconds.
- **Match countries whole, not region by region.** Our source's borders are
  rough: giving each region to the realm covering most of it put Sikkim in
  China and Rangpur in India. A region follows its country, with the few
  real exceptions listed by hand (`scripts/build-regions.mjs`).
- **Changing a border source fakes gains.** Better lines in 1994 made China
  and Mexico glow as if they won land. `build-gains.mjs` (`REDRAWN`) asks
  more of a gain at a survey drawn from another source.
- **Send the GPU colours, not shapes.** Remaking the province list for each
  year made it cut every polygon again. Keep the data array the same and
  change `updateTriggers`; hidden sets stay loaded with `visible: false`.
- **Check a phone by using it, not by its width.** The search box covered
  every panel's close button, and no layout check noticed. A real tap in
  `e2e:map` fails when something lies on top of the target.
- **Read every line before recording it.** Of 2,507 narration lines, about
  200 would have been spoken wrong: cut at "U.S.", Chinese left in
  brackets, bare labels. Kokoro also drops anything past ~500 sounds
  without an error; `breaths()` splits lines and the script stops if not.
- **`npm i --no-save X` removes other unsaved packages.** Installing
  kokoro-js deleted Playwright, and the reverse. Name both to keep both.
- **Audio has its own repository.** 203 MB in `main` would stay in its
  history for good and grow with each re-recording. If GitHub Pages'
  traffic limit is ever reached, copy the files and change `RECORDINGS`.
