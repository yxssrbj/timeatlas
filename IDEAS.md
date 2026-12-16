# Later ideas

Things we decided on but deliberately left out of v1. Nothing here is a maybe-we-should —
these came up in the brainstorm and are parked, not dropped.

## Era-based colour shift

The whole map's mood changes as you travel through time, blending smoothly as you drag the
slider:

- **1500s–1600s** — aged parchment, ink and gold
- **1700s–1800s** — crisper, engraved, deeper colours
- **1900s** — newsprint tones
- **today** — clean modern colour

*Prep already in v1:* colours live in theme tokens, so this is a palette swap driven by the
year, not a rewrite.

## Community-submitted sources

Let people add their own historical events and sources, so the atlas grows past a fixed
dataset.

Needs, before it ships:
- a required source link on every submission
- a review step
- a badge on the map separating **verified** entries from **community** ones

*Prep already in v1:* every event already carries `source` and `status`.

## 3D globe view

A globe as an alternative to the flat map. 2D first because it reads better, builds faster,
and borders are far simpler to draw — the globe is an added view, not a replacement.

## Extending before 1500

Push the range back into the ancient world. Blocked mainly on data: borders get sparse and
sources get thin. Seshat Databank is the likely addition here.

## Smaller things to revisit

- How the year slider itself should look and behave (tick marks for snapshot years, keyboard
  stepping, play/animate through time).
- Neighbour context in the detail panel — what was happening around this country at the same
  time, which is what scattered research usually misses.

## Conflicts, further on

The battle-and-war layer is in, but it could go further:

- **Fronts, not just dots.** Battles are single points; a war's reach is really a line or a
  region that moves year by year.
- **Pre-1816 belligerents.** Correlates of War starts in 1816, so for earlier wars we rely
  on whatever Wikidata names — about half of them. Brecke's Conflict Catalog (1400 on) is
  the obvious next source, if a usable copy can be found.
- **Scale.** Nothing on the map shows how big a battle was. Wikidata has casualty figures
  for some; pin size could carry it, honestly marked where the number is missing.
