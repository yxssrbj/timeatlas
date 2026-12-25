# TimeAtlas

An interactive historical world map — drag a year, the borders redraw, hover a country for a
quick peek, click for the full story. The colours change with the age you are in, from
parchment in the age of sail to screen cyan today. Icons mark 33 breakthroughs where they
happened, from the first voyage around the world to money by phone.

![Dragging the map through the years, then replaying Napoleon's 1812 invasion of Russia](docs/demo.gif)

```bash
npm install
npm run dev
```

The border snapshots in `public/borders/` and the battles and wars in
`public/conflicts.json` are committed, so a clone runs straight away. `npm run borders`
re-downloads and re-simplifies the borders from
[Historical Basemaps](https://github.com/aourednik/historical-basemaps); `npm run
conflicts` rebuilds the conflict data from Wikidata and Correlates of War (about twenty
minutes), then `public/battle-facts.json`, who fought each battle, who won and what it cost,
read from the fact box of its Wikipedia article; `npm run crosswalk` rebuilds `public/borders/realms.json`, which says which
Wikidata item each realm name is, so the detail panel never has to guess from the name;
`npm run provinces` rebuilds `public/provinces.json` and `public/rulers.json`, the province
shapes and who held each one in each snapshot year, with our sourced fixes for 1914 to 1960
(`scripts/correct-rulers.mjs`);
`npm run regions` rebuilds `public/regions.json` and `public/region-rulers.json`, today's
provinces for the maps of 1994 and 2012, and redraws those two maps' borders along them;
`npm run relief` rebuilds
`public/relief.png`, the shaded mountains under the realm colours (macOS: it uses `sips`);
both border and province builds end by fitting their shapes to Natural Earth's coastline,
so the two layers share one coast (`npm run coast` refits what is there; coast a layer misses
goes to the nearest realm or province). A whole island the borders miss goes to an owner looked
up in `scripts/fit-coast.mjs`, from 1994 on to today's, or to the one realm within 200 km, and
otherwise stays undrawn; the borders build also writes `public/borders/gains/`, the land each
realm took since the survey before, which glows when the slider reaches a survey year;
`npm run transfers` rebuilds `public/transfers.json`, every recorded handover of land since
1816, which the panel tells and the gains are checked by, so a border that was only drawn
differently doesn't count as land won;
`npm run corrections` puts our sourced fixes back on the maps, which a fresh border
download also gets;
the war replays are narrated by the Kokoro voice. In development the dev server speaks
each line live (once: `npm i --no-save kokoro-js`; without it the browser's own voice reads).
A deployed site has no server, so before deploying, `npm run narration` records the lines
into `public/narration/` (macOS, about 20 seconds a war; `-- 100 Q179250` records the 100
wars with the most battles plus any war ids named).

## Credit and licence

The province shapes and their rulers come from [Chronas](https://chronas.org) and are
**CC BY-SA 4.0**. `public/provinces.json` and `public/rulers.json` are built from that data,
so they carry the same licence: anyone redistributing them, changed or not, must credit
Chronas and share them under CC BY-SA 4.0 too. The borders come from
[Historical Basemaps](https://github.com/aourednik/historical-basemaps), and the coastline, shaded
relief and today's provinces, with the borders of 1994 and 2012, from [Natural Earth](https://www.naturalearthdata.com), which is public domain; the colours in `public/region-rulers.json` are Chronas'. The
independence dates are checked against Paul Hensel's
[ICOW Colonial History](https://www.paulhensel.org/icowcol.html) 1.1 and the
[Correlates of War](https://correlatesofwar.org) state list. The land transfers are its
[Territorial Change](https://correlatesofwar.org/data-sets/territorial-change) data, version 6:
Tir, Jaroslav, Philip Schafer, Paul Diehl and Gary Goertz. 1998. "Territorial Changes,
1816–1996: Procedures and Data", *Conflict Management and Peace Science* 16:89–97. Three
misfiled places are put right and five impossible sizes left out (`scripts/build-transfers.mjs`). The
war narration is Wikipedia's text (CC BY-SA 4.0), so `public/narration/` carries that
licence too, as does `public/battle-facts.json`; the narration is read by [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0). The
code is not covered by any of these.

- [PLAN.md](PLAN.md) — what v1 is and how it works
- [IDEAS.md](IDEAS.md) — what's parked for later

## Where it stands

Everything planned for v1 is in: the map with country and sea labels, the year slider
(1500 → today, nearest snapshot shown in between), hover cards, pan and zoom, a detail
panel that pulls its summary from Wikipedia and its rulers, portraits and events from
Wikidata, a search box, and a conflict layer:
battle pins for the year on the slider, and the wars underway listed in the corner —
hover one to light the realms that fought it, click it to see its battles joined by a line,
and point at a battle to single it out or play them in order with narration.

The search box finds what the map itself holds: places, wars, battles, cities, breakthroughs
and years. People come from Wikidata, and are put where and when they were born (or died, if
the map starts after that), only when it records one place and one year.

From 1918 on, names and rulers follow the year on the slider, not the nearest map: 1946 shows
Mandatory Palestine under the United Kingdom, 1948 shows Israel. `src/status.ts` holds that
table, and each entry with a ruler links the Wikipedia article it rests on. The borders
themselves still come from the nearest survey, and most wartime occupations of 1939 to 1945
aren't shown.

The line is the order of the battles and nothing more: our sources don't say who attacked or
which road an army took, so the map doesn't either. A realm lights only when its name is the
war's own name for that side or one checked by hand in `src/sides.ts`; the rest stay unlit.

The **Provinces** button under the year turns on a second layer: 2,492 provinces from
[Chronas](https://chronas.org), each washed in the colour of whoever held it that year, so
one ruler's reach reads as a block rather than a name on a border. The maps of 1994 and 2012
show today's real provinces from Natural Earth instead, about 3,400 of them, so 1994 is a
little off where a country has redrawn its provinces since. The layer is off until you ask
for it, since it is the heaviest thing on the map.

The battle and city marks are by Lorc and Delapouite, from
[game-icons.net](https://game-icons.net), CC BY 3.0.

Next up is whatever looks best from [IDEAS.md](IDEAS.md).

`npm test` runs the unit tests (node's own runner, no framework).
