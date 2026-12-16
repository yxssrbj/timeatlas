# TimeAtlas — Plan (v1)

An interactive historical world map. Drag a year, the borders redraw, hover a country
for a quick peek, click for the full story. Built so learning history feels like
wandering an old atlas, not studying.

## Scope of v1

- **2D world map**, full screen. (A 3D globe is a later idea.)
- **Year range: ~1500 → today.** Best data coverage and the most curiosity. Extending
  earlier is possible later without redoing anything.
- **Year slider** along the bottom. Borders redraw as you drag.
- **Hover card**: small, 2-second read — the country's name *as it was called that year*,
  its ruler or government, one headline event.
- **Click panel**, slides in from the right: the fuller story — timeline of events for that
  country in that period, key figures with portraits, links to related places.
- **Search bar**, small, top of the map. Takes a person, a country, a year, or a partial /
  half-remembered phrase ("Suleiman"). Suggestions appear as you type. Picking a result
  jumps the slider to the year, zooms the map to the place, and opens the panel.

## Look and feel

Parchment atlas: warm paper tones, muted country fills, an elegant serif. Dark mode as an
option. The point is that it reads like an antique map, not a spreadsheet.

The colour setup is kept flexible (theme tokens, not hard-coded hexes) so the later
era-based palette shift drops in without a rewrite.

## Layout

```
┌──────────────────────────────────────────────┐
│  [ search ]                                  │
│                                   ┌──────────┤
│              MAP (full screen)    │  detail  │
│                                   │  panel   │
│                                   │ (on click)
│  ┌─ hover card ─┐                 │          │
├──────────────────────────────────────────────┤
│  1500 ────────●──────────────────────── 2026 │
└──────────────────────────────────────────────┘
```

## Data

| What | Source | Notes |
|---|---|---|
| Historical borders | [Historical Basemaps](https://github.com/aourednik/historical-basemaps) (GeoJSON) | Snapshot years only. Between snapshots, show the nearest one. |
| Rulers, events, dates, places | [Wikidata](https://www.wikidata.org) | Free, structured, broad country coverage. |
| Portraits and images | [Wikimedia Commons](https://commons.wikimedia.org) | Public domain / free licences. |
| Early societies (later) | [Seshat Databank](https://seshatdatabank.info) | For when we extend before 1500. |

### Known data limits

- Borders exist at **snapshot years**, not every year. The UI must say which snapshot it is
  showing rather than pretend it is exact.
- Coverage thins out noticeably **before ~1500** — hence the v1 range.
- Portraits only exist for some eras. Fall back to coins, statues or maps, and label
  paintings as **artist's impression**, not a real likeness.

### Data shape

Every event carries a `source` (link) and a `status` (`verified` | `community`) **from day
one**, even though community submission is a later feature. Retrofitting provenance is
painful; carrying two extra fields is not.

## Build order

1. Map + year slider, borders redrawing from Historical Basemaps snapshots.
2. Hover card.
3. Click panel with events and figures.
4. Portraits.
5. Search.

## Out of scope for v1

See [IDEAS.md](IDEAS.md).
