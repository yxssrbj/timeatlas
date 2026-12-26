# TimeAtlas

**Five centuries of borders, wars and ideas on one map.** Drag the year and watch empires
grow, break up and disappear.

### [Open the map →](https://timeatlas-theta.vercel.app)

[![The world's borders changing from 1500 to today](docs/timeatlas.webp)](docs/timeatlas.mp4)

*Click the picture for the full-quality video (20 seconds, no sound).*

## What you can do

- **Travel from 1500 to today.** Borders come from 20 surveyed years, and the timeline shows
  how many battles were fought in each year. Land a country has just won glows gold.
- **Click a country** for its story, its rulers and what was happening there.
- **Replay a war.** 480 wars play battle by battle, read aloud by a recorded voice.
- **See who held each province**, and what it was called.
- **Find 33 breakthroughs** where they happened, from the first voyage around the world to
  money by phone.
- **Search** for a place, battle, person or year.

| Replay a war | See who held each province |
|---|---|
| ![Napoleon's 1812 invasion of Russia, with its battles joined by a line](docs/war.jpg) | ![Europe in 1914 with its provinces, coloured by who held them](docs/provinces.jpg) |

**Good places to start:** Napoleon's invasion of Russia in 1812, Europe in 1914, or Africa
between 1880 and 1914.

## How far to trust it

The map says only what its sources say, and they have limits:

- **Borders are drawn for 20 years, not every year.** In between, you see the nearest survey,
  and the timeline names it. From 1918 on, names and rulers do follow the exact year.
- **"No borders recorded" is not empty land.** It means our source draws no borders there. It
  says nothing about who lived and ruled there.
- **A war's line joins its battles by date**, up to its 12 best known. It is not the road an
  army took, and the sources don't say who attacked.
- **Provinces are least certain before 1914**, where some owners disagree with the borders.
  Most wartime occupations of 1939 to 1945 aren't shown.

Found a mistake? [Open an issue](https://github.com/yxssrbj/timeatlas/issues) with the year,
the place and a source.

## Run it yourself

```bash
npm install
npm run dev
```

All the map data is in the repository, so nothing else needs downloading or building first.
Country stories and rulers are read live from Wikipedia and Wikidata.

| Command | What it does |
|---|---|
| `npm test` | Runs the unit tests |
| `npm run build`, then `npm run preview` | Builds the site and serves it |
| `npm run e2e:map` | Uses the served map as a visitor would, in Safari's engine |
| `npm run bench:map` | Measures how smoothly the served map moves |

It is built with React, TypeScript and Vite. [deck.gl](https://deck.gl) draws the map on the
graphics card, and [d3](https://d3js.org) handles the projection and zoom.

**More to read:** [where the data comes from and how to rebuild it](docs/data.md) ·
[how version 1 was planned](PLAN.md) · [ideas for later](IDEAS.md)

## Credits and licences

| What | Source | Licence |
|---|---|---|
| Borders | [Historical Basemaps](https://github.com/aourednik/historical-basemaps) | GPL-3.0 |
| Provinces and their rulers up to 1960 | [Chronas](https://chronas.org) | CC BY-SA 4.0 |
| Coastlines, relief, and provinces and borders for 1994 and 2012 | [Natural Earth](https://www.naturalearthdata.com) | Public domain |
| Wars and battles | [Wikidata](https://www.wikidata.org) and [Correlates of War](https://correlatesofwar.org) | See each source |
| Stories, battle facts and narration text | [Wikipedia](https://en.wikipedia.org) | CC BY-SA 4.0 |
| Narration voice | [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) | Apache 2.0 |
| Battle and city marks | Lorc and Delapouite, [game-icons.net](https://game-icons.net) | CC BY 3.0 |

**If you reuse the data:** `public/provinces.json`, `public/rulers.json`,
`public/battle-facts.json` and the [recordings](https://github.com/yxssrbj/timeatlas-audio)
are CC BY-SA 4.0. Credit the source and share your version under the same licence. The
[data notes](docs/data.md) have the full citations. None of these licences covers this
project's own code.
