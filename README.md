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

Working: the map, the year slider (1500 → today, nearest snapshot shown in between), hover
cards, the detail panel, pan and zoom.

Next: Wikidata for events, rulers and portraits in the panel, then the search bar.
