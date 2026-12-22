# Status by year: who a country answered to in the year you picked

Approved and built on 22 December 2026. What changed while building is at the end.

## Why

The app shows the nearest survey map for every year, with that map's names. So Bangladesh
(1971) is on screen from 1942, and an independent Ukraine from 1978. Between 1918 and 2023,
101 countries appear as their own country before they were: 57 of them at once in 1953, 26 in
1978. TimeAtlas promises no false information, and this is the largest breach we know of.

## Goals

- From 1918 on, the name and ruler shown are the ones true in the chosen year.
  In 1946: "Mandatory Palestine, under United Kingdom". In 1948: "Israel".
- The same goes for the hover card, the panel, the map label, search and Reach.
- Known mistakes in the maps themselves are corrected, each with a source.
- A test fails if a country is ever shown as independent too early again.

## Non-goals

- Borders still come from the nearest survey map. We draw no new borders ourselves.
- Maps before 1918 aren't checked here.
- Wartime occupations aren't shown. The panel says so for 1939 to 1945.
- Colours don't change: a colony keeps its own colour, as colonies do today.

## Approaches considered

1. **A table of who ruled each country until when, read with the slider's year.** *Picked.*
   It covers all 101 countries, and the borders stay as close in time as they are now.
2. Correct only the 20 survey maps. Rejected: the 1945 map serves 1942 to 1952, so removing
   Israel from it makes 1950 wrong.
3. Never show a map from the future. Rejected: it removes only 19% of the wrong labels
   (2,319 country-years fall to 1,879), and it would show the Soviet Union in 1993.

## Part 1: the table

`src/status.ts` holds one row per country, keyed by the name the map file uses:

    Israel: [{ to: 1948, name: 'Mandatory Palestine', under: 'United Kingdom', page: 'Mandatory Palestine' }]

- `to` is the year it changed, and that year already shows the new status.
- `page` is the Wikipedia article. It is the source for the row, and the panel opens it.
- A country with several rulers has several entries: Libya under Italy, then under Britain
  and France. The dataset gives only the last ruler, so the earlier ones come from the article.
- `statusOf(name, year)` returns the name, ruler and page to show. No entry means the map's own
  name and ruler stand.
- The map file's name stays the key for colours, wars and Wikidata, so none of those change.

Special cases:

- **Disputed dates.** When independence was declared and recognised in different years, the
  panel gives both: Indonesia 1945 and 1949, Zimbabwe 1965 and 1980.
- **One shape, two states.** The label names both: "East and West Germany" (1978 to 1989),
  "North and South Vietnam" (1954 to 1975), "North Yemen and Aden" until 1967, then "North and
  South Yemen" until 1990.
- **Parts of a larger state.** Ukraine in 1980 reads "Ukraine, under Soviet Union".
- **Renames** use the same table: Zaire becomes DR Congo in 1997.

Search changes too: "Israel" goes to 1948 or later, and "Gold Coast" becomes findable.

## Part 2: corrections to the maps

A build step after the download, so a fresh download gets them again. Where a shape is
missing, we copy it from another survey or from Natural Earth.

| Map | Correction | Shape from |
|---|---|---|
| 1938 | Remove Hejaz, Hail and Emirate of Bin Shal'an from on top of Saudi Arabia, and the doubled Gulf states, Aden and Palestine | – |
| 1938 | North Yemen is Yemen, not Hejaz | the part of Hejaz outside Saudi Arabia on the 1945 map |
| 1938 | East Prussia belongs to Germany | the 1930 map |
| 1938 | Cambodia and Cochin China are under France | – |
| 1938 | Mesopotamia is Iraq, independent since 1932; Transjordan and Kuwait are separate | the 1945 map |
| 1920, 1930, 1938, 1945 | Cyprus is under the United Kingdom | the 1960 map |
| 1945 | Guyana is under the United Kingdom; Egypt is independent | – |
| 1945 to 2012 | The West Bank and Gaza are separate from Israel | Natural Earth |
| 1994 | Remove the unnamed shape covering Taiwan | – |
| 2012 | Southern Sakhalin is Russian | the 1994 map |
| 2012 | The Netherlands Antilles ended in 2010; name the islands separately | the same shapes |

**West Bank and Gaza.** The source draws both inside Israel on every map from 1945. The labels
would be "under Jordan" and "under Egypt" from 1949 to 1967, then "occupied by Israel" from
1967. Before 1948 they are part of Mandatory Palestine. This is the most sensitive label on the
map, so each phrase follows the linked article, and Gaza after 2005 states the disagreement.

Reach, the growth glow and the search list are then rebuilt. Britain's 1945 reach should rise
by about 5.5 million km², mostly India, Pakistan and Burma.

## Sources

- Independence dates and last rulers: ICOW Colonial History 1.1 (Paul Hensel).
- Second check: Correlates of War state list, 2016.
- Names, earlier rulers and map corrections: the Wikipedia article linked in each row.
- The README credits all three.

## Tests, written first

1. For every year from 1918 to 2023, no country is shown as independent before its date.
   Today this fails for 2,319 country-years. The dates used are kept with the test.
2. No country is shown under a ruler after its independence. Today Iraq and Egypt fail.
3. Every table entry has a name and a page, and its years run in order.
4. On the maps from 1938 on, no two shapes cover the same ground.
5. Named places land in the right country, such as Königsberg in 1938 and Taipei in 1994.

## Order of work

Each step is its own commit and leaves the app working.

1. The map corrections, with tests 4 and 5.
2. The table and `statusOf`, with tests 1 to 3.
3. The hover card, panel, map labels and search.
4. Reach, the glow and the README.

## Known limits after this

- Shapes can still be up to 17 years from the chosen year.
- Small islands missing from the source, such as Singapore and Bahrain, stay missing.
- Places neither dataset lists, such as Puerto Rico and Greenland, are not checked.

## Changed while building

- More map corrections than listed: "White Russia" on the 1930 map is the USSR, Switzerland
  is named on 1994 and 2012, north Yemen is Yemen on 1920 and 1930, and Northern Ireland is in
  the United Kingdom on every map.
- Reach is added up for the chosen year, not once per survey: a 1945 total would be wrong for
  1952. Britain falls from 16.2 million km² in 1946 to 11.1 million in 1949.
- Occupied land counts towards its occupier's reach, and the panel says "ruled, protected or
  occupied". Iceland doesn't count as Denmark's: they shared a king.
- The glow compares names of the time, so India no longer glows as new land in 1942, and a
  country that only changed its name doesn't glow.
- Oman reads "protected by United Kingdom" until 1970, as its article does.
