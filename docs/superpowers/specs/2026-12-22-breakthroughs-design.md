# Breakthroughs: what people worked out, where and when

Approved and built on 22 December 2026.

## Why

The colours tell you which age you are in; the breakthroughs give you something to find there.

## Goals

- 33 icons, each at its place. An icon appears in its own year and goes when its era ends.
- Clicking one opens a card: what, when, where, a short story and its source.
- A button hides them. A chosen war hides them too, so its line has the map to itself.

## Honesty rules

- A source must give both the year and the place. Anything without them is left out.
- The card says "this happened here", never "this country had it".
- Where a first is disputed, or the pin isn't on the exact spot, the card says so.
- We look in every region. 17 of the 33 are outside Europe, the US and the Soviet Union,
  counting Ottoman Istanbul.
- Every year, place and sentence rests on Wikipedia alone, with no second source checked.

## Approaches considered

1. **Our own short text, checked against the article.** *Picked*: many articles are about a
   person or a mountain, so their opening lines miss the breakthrough. It also needs no network.
2. Wikipedia's opening lines, fetched live. Rejected for that reason.
3. Pulling inventions from Wikidata in bulk. Rejected: many without a place, and mostly Western.

## How it is built

- `src/breakthroughs.ts`: the entries, `reached(b, year)`, and `spread()`, which moves icons
  apart until none overlap. A stem ties each icon to its exact place.
- `src/WorldMap.tsx` draws them; `src/App.tsx` holds the button and the card.

## Age of sail (1500–1699)

| Year | What | Where | Position | Note |
|---|---|---|---|---|
| 1522 | [First voyage around the world](https://en.wikipedia.org/wiki/Magellan_expedition) | Sanlúcar, Spain | 36.77, -6.35 | Where the last ship came home. |
| 1554 | [Silver refined with mercury at scale](https://en.wikipedia.org/wiki/Patio_process) | Pachuca, Mexico | 20.1, -98.75 |  |
| 1577 | [Taqi ad-Din’s observatory](https://en.wikipedia.org/wiki/Constantinople_observatory_of_Taqi_ad-Din) | Istanbul, Ottoman Empire | 41.01, 28.95 | Destroyed in 1580. |
| 1592 | [Turtle ship’s first battle in the Imjin War](https://en.wikipedia.org/wiki/Battle_of_Sacheon_%281592%29) | Sacheon, Korea | 35.07, 128.08 | Older turtle ships are recorded in 1413, so not "invented 1592". |
| 1596 | [Li Shizhen’s great book of medicines](https://en.wikipedia.org/wiki/Bencao_Gangmu) | Nanjing, China | 32.06, 118.78 |  |
| 1608 | [Telescope](https://en.wikipedia.org/wiki/History_of_the_telescope) | Middelburg, Netherlands | 51.5, 3.62 | First patent application; pinned at the maker’s town. |

## Enlightenment (1700–1799)

| Year | What | Where | Position | Note |
|---|---|---|---|---|
| 1712 | [Steam engine that pumps mines](https://en.wikipedia.org/wiki/Newcomen_atmospheric_engine) | Tipton, England | 52.53, -2.08 |  |
| 1721 | [Smallpox inoculation, learned from Onesimus](https://en.wikipedia.org/wiki/Onesimus_%28Bostonian%29) | Boston, North America | 42.36, -71.06 | An enslaved man who described the African practice. |
| 1734 | [Giant sundials and star instruments](https://en.wikipedia.org/wiki/Jantar_Mantar%2C_Jaipur) | Jaipur, India | 26.92, 75.82 | Year it was completed. |
| 1780 | [Mysore’s iron-cased war rockets](https://en.wikipedia.org/wiki/Mysorean_rockets) | Pollilur, India | 12.83, 79.7 | A battle they were used in, not their invention. Pinned at nearby Kanchipuram. |
| 1783 | [People fly in a balloon](https://en.wikipedia.org/wiki/Montgolfier_brothers) | Paris, France | 48.86, 2.27 |  |
| 1796 | [Smallpox vaccine](https://en.wikipedia.org/wiki/James_Phipps) | Berkeley, England | 51.69, -2.46 |  |

## Age of steam (1800–1879)

| Year | What | Where | Position | Note |
|---|---|---|---|---|
| 1804 | [Surgery under general anaesthetic](https://en.wikipedia.org/wiki/Hanaoka_Seish%C5%AB) | Wakayama, Japan | 34.23, 135.17 | "Said to be the first"; pinned at his home region. |
| 1825 | [Public steam railway](https://en.wikipedia.org/wiki/Stockton_and_Darlington_Railway) | Darlington, England | 54.53, -1.55 |  |
| 1827 | [Oldest surviving photograph](https://en.wikipedia.org/wiki/View_from_the_Window_at_Le_Gras) | Saint-Loup-de-Varennes, France | 46.73, 4.86 |  |
| 1852 | [Everest found to be the highest mountain](https://en.wikipedia.org/wiki/Mount_Everest) | Dehradun, India | 30.34, 78.03 | Radhanath Sikdar’s calculation; announced in 1856. |
| 1869 | [Suez Canal opens](https://en.wikipedia.org/wiki/Suez_Canal) | Port Said, Egypt | 31.26, 32.31 | Partly dug with forced labour, which the card should say. |
| 1876 | [Telephone](https://en.wikipedia.org/wiki/Alexander_Graham_Bell) | Boston, US | 42.36, -71.06 |  |

## Age of electricity (1880–1944)

| Year | What | Where | Position | Note |
|---|---|---|---|---|
| 1886 | [Practical motor car](https://en.wikipedia.org/wiki/Benz_Patent-Motorwagen) | Mannheim, Germany | 49.49, 8.47 |  |
| 1897 | [Mosquitoes shown to spread malaria](https://en.wikipedia.org/wiki/History_of_malaria) | Secunderabad, India | 17.44, 78.5 |  |
| 1903 | [Powered flight](https://en.wikipedia.org/wiki/Wright_Flyer) | Kitty Hawk, US | 36.08, -75.7 |  |
| 1909 | [Chagas disease discovered](https://en.wikipedia.org/wiki/Carlos_Chagas) | Lassance, Brazil | -17.89, -44.58 |  |
| 1921 | [Insulin](https://en.wikipedia.org/wiki/Insulin) | Toronto, Canada | 43.66, -79.39 |  |
| 1928 | [Penicillin](https://en.wikipedia.org/wiki/Discovery_of_penicillin) | London, England | 51.52, -0.17 |  |

## Space and computers (1945–today)

| Year | What | Where | Position | Note |
|---|---|---|---|---|
| 1945 | [First atomic bomb test](https://en.wikipedia.org/wiki/Trinity_%28nuclear_test%29) | New Mexico, US | 33.68, -106.48 |  |
| 1951 | [Hormone behind the birth control pill](https://en.wikipedia.org/wiki/Norethisterone) | Mexico City, Mexico | 19.43, -99.13 |  |
| 1957 | [First satellite, Sputnik 1](https://en.wikipedia.org/wiki/Sputnik_1) | Baikonur, Soviet Union | 45.97, 63.3 |  |
| 1964 | [Bullet train](https://en.wikipedia.org/wiki/Tokaido_Shinkansen) | Tokyo, Japan | 35.68, 139.77 |  |
| 1967 | [Human heart transplant](https://en.wikipedia.org/wiki/Christiaan_Barnard) | Cape Town, South Africa | -33.94, 18.46 |  |
| 1969 | [People land on the Moon](https://en.wikipedia.org/wiki/Apollo_11) | launched from Florida, US | 28.61, -80.6 | Pinned at the launch pad. |
| 1977 | [Last natural case of smallpox](https://en.wikipedia.org/wiki/Ali_Maow_Maalin) | Merca, Somalia | 1.71, 44.77 | Closes the story that starts in 1721. |
| 1989 | [World Wide Web](https://en.wikipedia.org/wiki/World_Wide_Web) | CERN, Switzerland | 46.23, 6.06 | Year it was proposed; public in 1993. |
| 2007 | [Phone money, M-Pesa](https://en.wikipedia.org/wiki/M-PESA) | Kenya | -1.29, 36.82 | Launched across Kenya; pinned at the operator’s base in Nairobi. |

## In reserve

Year confirmed, and good swaps: vanadium (Mexico, 1801), periodic table (Russia, 1869), yellow
fever and mosquitoes (Carlos Finlay, Cuba, 1881), MSG and "umami" (Tokyo, 1908), citrated-blood
transfusion (Buenos Aires, 1914), rooftop TV antenna (Sendai, 1926), Raman effect (India, 1928),
transistor (US, 1947), artemisinin (China, 1972), QR code (Japan, 1994), pendulum clock
(Netherlands, 1656), Copernicus's book (Nuremberg, 1543), Newton's *Principia* (1687).
