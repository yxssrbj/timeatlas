# TimeAtlas

An interactive historical world map — drag a year, the borders redraw, hover a country for a
quick peek, click for the full story.

```bash
npm install
npm run dev
```

The border snapshots in `public/borders/` are committed, so a clone runs straight away.
`npm run borders` re-downloads and re-simplifies them from
[Historical Basemaps](https://github.com/aourednik/historical-basemaps).

- [PLAN.md](PLAN.md) — what v1 is and how it works
- [IDEAS.md](IDEAS.md) — what's parked for later

## Where it stands

Everything planned for v1 is in: the map with country and sea labels, the year slider
(1500 → today, nearest snapshot shown in between), hover cards, pan and zoom, a detail
panel that pulls its summary from Wikipedia and its rulers, portraits and events from
Wikidata, and a search box that takes a place, a person or a year.

Next up is whatever looks best from [IDEAS.md](IDEAS.md).

`npm test` runs the unit tests (node's own runner, no framework).
