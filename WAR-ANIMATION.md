# The animated war layer — plan

Not built yet. This is the design to work from.

What we have now is a map that *marks* war: red dots where battles were, a tint on the
countries that fought. What this plan is for is the other thing — small armies that march
across the map, ships that sail, shells and missiles that arc, battles that go up in a puff
of smoke. Cartoon-flat, not realistic, and fun to watch.

## What it looks like

One war at a time, the one you hover or click. The rest of the map stays still, so the eye
has somewhere to go and the thing never turns into a screensaver.

When a war is lit:

1. **Figures march.** Two to four small silhouettes per route, walking from the attacker's
   territory toward the battle, looping every six seconds or so, staggered so they don't
   move as a block.
2. **Battles puff.** Each battle pin for the year on the slider throws a ring of smoke that
   expands and fades, every couple of seconds.
3. **Shells and missiles arc.** From 1900 on, a thin dashed trail lifts off the ground,
   arcs, and lands on the battle. Before that, cannon get a short flat arc instead.
4. **Ships sail.** A naval battle draws its figures across the water, not over land.

Drag the slider and the scene changes with the year: different battles, figures from the
right era, and the war's own years deciding when it starts and stops.

## The figures

Flat two-tone silhouettes, about 18 px, one path each, picked by era:

| Era | Land | Horse | Sea | Fire |
|------|------|-------|-----|------|
| before 1700 | pikeman | cavalry | sailing ship | cannon |
| 1700–1900 | line infantry | cavalry | frigate | field gun |
| 1900 on | infantry | tank | battleship | plane, missile |

Each is one SVG path in a `figures.ts` sprite table, keyed by era and kind. No image files,
no sprite sheets — paths scale and take the side's colour from CSS.

## The palette

Everything sits on the parchment, so the war colours are dark and desaturated: they read as
ink and pigment, not as neon. Three sides at most, which covers nearly every war we have.

| Role | Hex | Where |
|------|-----|-------|
| Attacker / first side | `#8c2f28` | oxblood — already the battle-pin colour |
| Defender / second side | `#2f5a6e` | deep slate blue, far darker than the sea so it never reads as water |
| Third party, allies | `#7a6327` | dark brass |
| Movement line | `#3a2d1d` at 40% | ink, with the side's colour on the arrowhead |
| Smoke | `#d9cdb4` over `#6b5b45` | pale warm puff, brown shadow |
| Spent, or an earlier year of the war | side colour at 35% | so the past of a long war stays visible but quiet |

Oxblood against slate blue differs in both hue and lightness, so it survives colour
blindness; brass is a third step away from both. All three are already in the family of the
existing `--land-*` tones.

## How it's built

Stay in the SVG map we already have. One `<g className="theatre">` above the battle pins,
holding the lit war's scene and nothing else.

- **Routes** come from `d3-geo`'s `geoInterpolate` — a great-circle walk from the attacking
  realm's centroid to the battle's coordinates. `geoPath` already gives us centroids.
- **Motion** is one `requestAnimationFrame` loop in a `useTheatre` hook, writing a
  `transform` on each figure's `<g>`. No animation library: a loop, a clock, and a position
  along the route is the whole of it.
- **The scene** is derived, not stored: given a war and a year, work out the battles, the
  sides, the era, and lay out the routes. A pure function, so it can be tested without a
  browser, the way `warsIn` and `realmsAtWar` are.
- **Count:** a lit war is at most a handful of battles and twenty-odd figures. SVG handles
  that without trouble. Only if we ever animate every war at once would canvas or WebGL
  come into it, and we shouldn't.

## Libraries — what to use and what to leave

Worth saying plainly: there is no library that does *this*. The animated-map packages are
built for flight paths and taxi trips on a slippy basemap, not for little armies on a
parchment atlas. The sensible answer is to use what we already have for the hard part
(spherical geometry, projection) and write the easy part (moving a sprite along a path)
ourselves, which is maybe fifty lines.

| Option | What it would give us | Verdict |
|--------|----------------------|---------|
| **d3-geo** (already a dependency) | great-circle routes via `geoInterpolate`, projection, centroids | **Use.** Nothing to add |
| **game-icons.net** | ~4,000 flat silhouettes — soldiers, cavalry, ships, tanks, cannon — SVG, from the `game-icons/icons` repo | **Use.** CC BY 3.0: each icon credits its own author, so the credit line names the authors of the ten we take and links the site |
| **d3-interpolate** | easing and tweening | **Skip.** Already present under d3, but a position along a route is `geoInterpolate(a, b)(t)` and easing is one line — not worth a direct dependency |
| **PixiJS** | WebGL sprites, thousands at once | **No**, unless SVG stutters, which at twenty figures it won't |
| **deck.gl** (ArcLayer, TripsLayer) | animated arcs and trips, built for exactly this motion | **No.** Its layers assume a web-mercator viewport over a basemap; the custom-projection view is planar and isn't documented to take a d3 projection. It would fight both our projection and the parchment look |
| **GSAP, anime.js, Framer Motion** | timelines and easing | **No.** A rAF loop covers everything here |
| **Lottie** | designer-made animations played back | **No.** Needs After Effects to author |

### Is there a repo that already does this?

Looked, and no — not as something we could build on:

- **orbat-mapper** — an order-of-battle web app, not a library to import.
- **WarSimulations** (MIT) — draws animated attack and movement arrows, but it's Python and
  simulates battles rather than replaying historical ones. Worth a look for how it styles
  the arrows, nothing more.
- **The American Battlefield Trust animated maps** — the thing we're aiming at visually, but
  hand-authored video, not code.

The pattern across all of them: the mapping is a library, the animation is custom. That's
what this plan does.

## Honesty, since this is a history app

We know **who** fought, **where** a battle was, and **when**. We do not know the route an
army took, how many there were, or which direction they came from. The figures are a
stylised reading, not a reconstruction: the layer says so in the panel, in the same voice as
the event sources, and the number of figures never implies a number of troops.

## What was built, and what the sources turned out to allow

Built in full, with two findings that changed the shape of it.

**Army sizes are not there.** Wikidata records the number of combatants for 4 battles out
of 5,174, and a death toll for 65. Borodino, one of the most written-about battles in
Europe, carries neither. So the number of columns can only be a rough reading: where a
figure exists it sets the width of the march, and where it doesn't the map shows three
columns and says in the panel that nobody counted.

**But the campaigns are there.** 4,477 of those battles say which war they belonged to, and
every one carries its exact date. That is better than numbers for this purpose: the road a
side walks is now the war's own battles in the order they were fought — Vilnius, Saltanovka,
Valutino, Borodino, Tarutino, Maloyaroslavets — rather than a straight line at an enemy
capital. The straight line survives only as the fallback for a war whose battles Wikidata
doesn't link.

## Build order

1. Pick the ten silhouettes from `game-icons/icons` and write the credit line.
2. `figures.ts` — the paths and the era table. Static render, no motion.
3. `theatre.ts` — the pure scene function: war plus year gives routes, figures, timings.
   Tested.
4. The rAF hook and the `<g>` that draws a still scene at a fixed time.
5. Motion: marching, the smoke puff, the arcs.
6. Wire it to hover and click, and to the slider; tune the speeds until it reads as calm
   rather than busy.

## Added after the first pass

- **Cities.** `public/cities.json` holds the 1,226 places Wikidata records as the capital of
  a state, with where they are and, for 564 of them, when they were founded. The map names
  the six nearest the march, and leaves out any founded after the year on the slider.
- **Territory growth.** A realm that was not on the map at the previous survey rises into
  its colour over 1.6 seconds. It is survey to survey, not a continuous spread: the basemaps
  give a snapshot every few years, so there is nothing in between to animate. Ground gained
  by a realm that already existed is not shown, because that needs the two outlines compared,
  not the two name lists.
- **Dates.** Wikidata writes a year-only date as 1 January. The build now reads the date's
  precision and keeps the day only when the source really gives one: 4,436 of 5,174 battles.
  The rest keep their year and are walked last, so the Battle of Smolensk no longer opens
  the 1812 campaign five months before Vilnius.

## The look, second pass

- **A march is an arrow, not a line.** A soft blurred haze under a solid stroke, light
  running along it in dashes, and a head turned into the last leg, in that side's colour.
- **A plume rises only over the battles the map names.** Six wisps, dark, drifting as they
  climb. Every field smoking at once was a grey mass across half of Russia.
- **Nothing is labelled twice over.** Town names and battle names go through one pass that
  measures each label as a box, so a long name no longer sits on top of another.
- **Only the four sides nearest the fighting march**, and a side whose homeland is more
  than 25° away comes onto the map on its way in. Clicking an Afghan war used to send
  columns from Canada, Norway and Australia across the world.

## The look, third pass: a photograph under the borders

The reference maps are satellite imagery, not a flat palette. So the map now draws
Natural Earth II (shaded relief and water, public domain) under the borders, and the
projection changed from Natural Earth to equirectangular, where that image is simply a
rectangle and needs no reprojection. A realm is a thin wash of colour over the terrain, a
country at war a strong one with a glow around it, and the lettering is white with its own
shadow, the way those maps letter theirs.
