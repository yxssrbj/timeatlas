# Reach: how much of the world a realm held, per survey

The first of three strength readings (reach, army, economy) for the country panel. Army and
economy come later, each with its own carefully checked matching to outside data.

## Why

To compare powers at a moment: who mattered in a given year, and on what grounds. None of the
atlases in COMPETITION.md gives a strength reading, so this is one of the things that sets
TimeAtlas apart.

## Goals

- The country panel shows, for the survey on screen:
  - **home land**: km² and rank among that year's realms;
  - **with subjects**, when other realms answer to it: km², rank among realms that rule others,
    and how many realms answer to it (France 1914: 0.5M km² at home, 11.2M km² with its colonies);
  - **change in home land since the survey before**, gains and losses together, e.g.
    "−1.3 million km²", "about the same" under 5% and 100,000 km² (a redrawn border, not a change), or "new"
    when the name wasn't on the previous survey.
- Works for every realm in every survey year, 1500 to 2012.

## Non-goals and anti-goals

- No army or economy figures yet.
- Nothing estimated or guessed: every number is measured from the map's own borders.
- Renamed realms are not linked: Muscovy becoming Russia reads as "new", as the glow does.
- No reach-over-time chart yet, though the data below would allow one.

## Approaches considered

1. **Reach first, army and economy later**, computed from data the project already has.
   *Picked*: useful at once for every realm; army and economy get their own careful step.
2. All three at once from Correlates of War and Maddison, with a realm-to-country matching
   table. Rejected for now: the matching is the hard part and deserves its own step.
3. Live from Wikidata when a panel opens. Rejected: sparse figures from mixed years and sources
   would make the gaps random rather than explainable.

## How it is built (decided together)

- **At build time**, `scripts/build-names.mjs` measures every realm in every survey and adds
  to each entry of `public/borders/names.json`: `reach: { "<year>": [home km², with-subjects
  km², subject count] }`. The app already loads this file for search, so no new request.
- **Overlord labels**: the source names overlords inconsistently (British India answers to
  "United Kingdom", Egypt to "United Kingdom of Great Britain and Ireland", Finland to "Russia",
  not "Russian Empire"). A short hand-written list in the build script says which labels mean
  the same realm. It lives in the code, where it can be read and checked.
- **In the app**, a small function `reachOf(names, name, year, surveys)` in `src/reach.ts`
  works out ranks and the change from that table, with unit tests. The panel shows a "Reach"
  block under "Answered to".
- **Self-check** in the build: France's reach with subjects in 1914 must be 10–12.5M km², and
  the USSR's home land in 1920 18–23M km².

## Found while building

- The source draws the 1920 USSR over itself, so each realm's pieces are merged before
  measuring; adding them up gave 40M km² instead of 21.5M.
- The source marks some colonies as independent (Algeria in 1900 and 1920, "Western Australia
  (UK)" in 1880, Canada throughout), so totals with subjects can run low. They are not
  corrected by hand; the panel says so. The change line uses home land only, because these
  labels would show up there as sudden gains and losses.

## Left to the builder

- Wording and layout of the Reach block, kept in the panel's existing style.
- Which overlord labels go in the list: start with those that hold the most land, and print any
  overlord label that matches no realm name, so the list can be checked.
- Unclaimed land and blank names are left out of ranks.
