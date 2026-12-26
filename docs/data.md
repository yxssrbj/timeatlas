# The data: where it comes from and how to rebuild it

Everything here is already built and committed, so you only need these commands to change or
refresh the data. Those marked *macOS* use tools that come with it.

| Command | Rebuilds | From |
|---|---|---|
| `npm run borders` | `public/borders/`, including `gains/` | Historical Basemaps |
| `npm run provinces` | `public/provinces.json`, `public/rulers.json` | Chronas |
| `npm run regions` | `public/regions.json`, `public/region-rulers.json`, and the borders of 1994 and 2012 | Natural Earth |
| `npm run coast` | The fit of borders and provinces to one coastline | Natural Earth |
| `npm run relief` | `public/relief.png` (*macOS*) | Natural Earth |
| `npm run corrections` | Our sourced fixes to the borders | Listed in `scripts/correct-maps.mjs` |
| `npm run crosswalk` | `public/borders/realms.json` | Wikidata |
| `npm run conflicts` | `public/conflicts.json`, `public/battle-facts.json` (about 20 minutes) | Wikidata, Correlates of War, Wikipedia |
| `npm run transfers` | `public/transfers.json` | Correlates of War |
| `npm run narration` | The recordings, in their own repository (*macOS*) | Wikipedia, read by Kokoro |

## Borders

- **Gains.** `public/borders/gains/` holds the land each realm took since the survey before,
  which glows when the slider reaches a survey year. Gains are checked against
  `transfers.json`, every recorded handover of land since 1816, so a border that was only
  drawn differently doesn't count as land won.
- **Coastline.** Borders and provinces are both fitted to Natural Earth's coast, so the two
  layers share one. Coast that a layer misses goes to the nearest realm or province. A whole
  island the borders miss goes to an owner looked up in `scripts/fit-coast.mjs` (today's owner
  from 1994 on), or to the one realm within 200 km. Otherwise it stays undrawn.
- **Names.** `realms.json` says which Wikidata item each realm is, so the panel never has to
  guess from a name.
- **Status by year.** From 1918 on, `src/status.ts` gives the name and ruler for the exact
  year: 1946 shows Mandatory Palestine under the United Kingdom, 1948 shows Israel. Each entry
  with a ruler links the Wikipedia article it rests on.

## Provinces

- **Up to 1960:** 2,492 provinces from Chronas, coloured by who held them. For 1914 to 1960,
  `scripts/correct-rulers.mjs` fixes owners from sourced entries.
- **1994 and 2012:** about 3,400 of today's provinces from Natural Earth, with those two maps'
  borders redrawn along them. 1994 is a little off where a country has redrawn its provinces
  since.

## Wars

- **Sides.** A realm lights up only when its name is the war's own name for that side, or one
  checked by hand in `src/sides.ts`. The rest stay unlit.
- **Battle facts.** Who fought, who won and what it cost come from the fact box of each
  battle's Wikipedia article.
- **People** in the search box come from Wikidata. They are placed where and when they were
  born, or died if the map starts after that, only when it records one place and one year.

## Narration

The recordings (480 wars, about 200 MB) live in
[timeatlas-audio](https://github.com/yxssrbj/timeatlas-audio), which the site plays them from.
`RECORDINGS` in `src/narration.ts` holds the address. If one can't be loaded, the browser's
own voice reads the line.

To record more, clone that repository next to this one and run `npm run narration`. Wars
already recorded are skipped, so delete a war's folder to record it again.

## Citations

- **Land transfers:** [Territorial Change](https://correlatesofwar.org/data-sets/territorial-change),
  version 6. Tir, Jaroslav, Philip Schafer, Paul Diehl and Gary Goertz. 1998. "Territorial
  Changes, 1816–1996: Procedures and Data", *Conflict Management and Peace Science* 16:89–97.
  Three misfiled places are put right and five impossible sizes left out
  (`scripts/build-transfers.mjs`).
- **Independence dates** are checked against Paul Hensel's
  [ICOW Colonial History](https://www.paulhensel.org/icowcol.html) 1.1 and the
  [Correlates of War](https://correlatesofwar.org) state list.
- **Provinces:** `provinces.json` and `rulers.json` are built from [Chronas](https://chronas.org)
  and carry its CC BY-SA 4.0 licence. The colours in `region-rulers.json` are Chronas' too.
