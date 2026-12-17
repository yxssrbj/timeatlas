# What else is out there, and what each one is missing

Checked 17 December 2026. Where it says **seen**, I opened the site and looked; where it says
**reported**, it comes from the project's own pages, an app-store listing or a directory, which
are not independent.

The gaps below are measured against what TimeAtlas does or is trying to do: a year slider over
real border snapshots, a detail panel sourced from Wikidata, and an animated war layer with
marching figures, a campaign road and smoke.

---

## Chronas — chronas.org (seen)

A 3D globe with province-level polygons for most of recorded history, epochs along the bottom,
and marker layers for people, battles, cities and religions, all linked to Wikipedia. The
deepest free dataset of the lot.

**Doesn't have**
- No animation of a war: battles are pins, and nothing moves between them. No armies, routes or
  fronts.
- No campaign as a sequence. You cannot pick a war and watch it in order.
- Heavy to read: the map is a wall of colour at first load, and the controls take learning.
- Slow first paint, and it leans on your graphics card (the author says so).
- No stated strength-of-country reading: no army, economy or reach per era.

## GeaCron — geacron.com (seen)

Year-by-year political maps from 3000 BC, with a year stepper and Wikipedia links on the labels.

**Doesn't have**
- No battles or wars on the map at all.
- Flat raster output with limited zoom on the free tier; the 3D globe, deeper zoom and no ads are
  the paid one (one-off licence, listed around $45 — *reported*).
- No event detail in the page: a label sends you to Wikipedia instead of telling you anything.
- Dated interface: page reloads for each step, no modern panning.
- No way to get the polygons out for your own use (*reported*).

## Running Reality — runningreality.org (seen)

The most serious data model here: any day from 3000 BC to today, down to street level, with
cities, armies, ships and people, every fact carrying a citation, and an edit path for
volunteers. Free.

**Doesn't have**
- No visual drama: it is an OpenStreetMap-style vector map. Nothing marches, nothing burns.
- A war is records and dates, not a picture you can watch.
- Its own pages say the baseline timeline is still being built, so coverage is uneven.
- Steep for a newcomer: it reads like a research tool, which is what it is.

## OpenHistoricalMap — openhistoricalmap.org (reported)

OpenStreetMap's stack applied to history: anyone can edit, and features carry their own date
ranges. Strongest on boundaries and objects.

**Doesn't have**
- Events are out of scope by design — it maps *things*, not what happened. Battles exist only in
  one US Civil War project.
- No war layer, no campaign, no animation.
- Coverage is patchy and depends entirely on who has mapped what.
- No ready "pick a year, see the world" reading for a casual visitor.

## OmniAtlas — omniatlas.com (reported)

Region-by-region political maps where you step to the next event with a button, with a written
note for each change.

**Doesn't have**
- No single world view driven by a slider: you move through one region's events at a time.
- Static images, so nothing animates and nothing is clickable in the map itself.
- No battle or campaign layer beyond the change in borders.

## World History Maps (iOS, App Store id1013483861) — (reported)

The closest thing to our war layer that I found: a timeline from 3000 BC to 1900 AD with animated
borders, routes and military campaigns.

**Doesn't have**
- iPhone and iPad only — no web, so no link you can send anyone.
- Stops around 1900 by the developer's own plan; everything after is "later".
- A prepared set of campaigns rather than a live dataset: it animates what was drawn for it, not
  whatever Wikidata knows about a war you click.
- Worth a proper look on a device before trusting any of this.

## Old Maps Online / TimeMap — oldmapsonline.org (reported)

Half a million scanned historical maps, found by place and date.

**Doesn't have**
- It shows old *maps*, not historical data: no borders you can query, no events, no countries to
  click.
- Nothing animated, nothing per-war.

## Centennia Historical Atlas — historicalatlas.com (reported)

A desktop program that plays European borders forward as a smooth film, 1000–2000 AD.

**Doesn't have**
- Not a website: a download, Windows and Mac, and paid beyond the free 1789–1939 nations edition.
- Europe and the Middle East, not the world.
- No live sources behind it, no clickable Wikidata, no battles as such.

## Historical Basemaps (github.com/aourednik/historical-basemaps) — (seen, we use it)

The border snapshots this project draws. A dataset, not an app: no interface, no events, no
detail, and the snapshots are years apart with no claim of precision between them.

---

## Where that leaves us

What nobody above does, on the web, for free: **pick a war and watch it play out** — the sides
lit on the map, columns walking the real battles in the order they were fought, smoke over the
ones that mattered, each battle and ruler carrying its source.

Where we are behind, honestly:

- **Coverage.** We start at 1500; Chronas, GeaCron and Running Reality start thousands of years
  earlier.
- **Detail.** One polygon per realm, where Chronas and Running Reality have provinces and towns.
- **Citations per fact.** Running Reality cites everything; we carry a source per event and say
  when a number is missing, which is not the same thing.
- **No editing.** Chronas, OpenHistoricalMap and Running Reality all take contributions. We take
  none, and the community-sources idea is still parked in IDEAS.md.
