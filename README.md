# TimeAtlas

An interactive historical world map — drag a year, the borders redraw, hover a country for a
quick peek, click for the full story.

```bash
npm install
npm run dev
```

The border snapshots in `public/borders/` and the battles and wars in
`public/conflicts.json` are committed, so a clone runs straight away. `npm run borders`
re-downloads and re-simplifies the borders from
[Historical Basemaps](https://github.com/aourednik/historical-basemaps); `npm run
conflicts` rebuilds the conflict data from Wikidata and Correlates of War (about ten
minutes); `npm run crosswalk` rebuilds `public/borders/realms.json`, which says which
Wikidata item each realm name is, so the detail panel never has to guess from the name.

- [PLAN.md](PLAN.md) — what v1 is and how it works
- [IDEAS.md](IDEAS.md) — what's parked for later

## Where it stands

Everything planned for v1 is in: the map with country and sea labels, the year slider
(1500 → today, nearest snapshot shown in between), hover cards, pan and zoom, a detail
panel that pulls its summary from Wikipedia and its rulers, portraits and events from
Wikidata, a search box that takes a place, a person or a year, and a conflict layer:
battle pins for the year on the slider, and the wars underway listed in the corner —
hover one to tint the realms that were fighting it, click it to watch small figures march
from each side toward the fighting, with smoke where the battles were.

Those figures are silhouettes from [game-icons.net](https://game-icons.net), CC BY 3.0, by
Delapouite, Lorc, Skoll, Cathelineau and Quoting. They are a stylised reading of a war, not
a reconstruction: the sources say who fought, where and when, and nothing about routes or
numbers.

Next up is whatever looks best from [IDEAS.md](IDEAS.md).

`npm test` runs the unit tests (node's own runner, no framework).
