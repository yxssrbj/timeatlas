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

## How strong was it, in that year

Right now a country's panel says who ruled and what happened. It doesn't say how the place
was actually doing — whether this was its height or its decline. The idea is a few measures
of strength in the panel, for the year on the slider:

- **Army and navy.** Troop numbers, ships, what it could put in the field.
- **Economy.** Population, revenue or treasury, trade — whatever can be sourced for the era.
- **Reach.** Territory held, and how that compares with the same country a century earlier.

The point is that clicking a country tells you at a glance whether it was rising or fading,
not just who sat on the throne.

Hard part: sourcing. Wikidata has population for some state-years and little else; the
economic history series (Maddison for GDP and population, the national-accounts datasets)
cover the modern centuries well and thin out fast before 1800. Numbers for earlier eras are
estimates and disagree between historians, so anything shown has to name its source and the
year it refers to, and say plainly where it's an estimate — the same rule the events follow.
