// Builds public/transfers.json: every recorded change of who held a piece of land since 1816,
// from the Correlates of War project's Territorial Change data, version 6 (Tir, Schafer,
// Diehl and Goertz 1998). The panel lists them, and build-gains.mjs checks the maps by them.
//
//   npm run transfers      (downloads the list, then runs this and build-gains.mjs)
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const PUBLIC = join(dirname(fileURLToPath(import.meta.url)), '..', 'public')

// The list numbers its places. After each number: what to call it, then the names our maps
// give it. "A<1918" is what it is called before 1918, "A>1950" a map name that only means
// this place from 1950 on (before that, the maps' Congo is the Kongo kingdom).
const PLACES = `
0 the League of Nations
1 Allied or UN control
2 the United States|United States|United States of America
3 Alaska
4 Hawaii|Kingdom of Hawaii
5 the Virgin Islands|United States Virgin Islands
6 Puerto Rico
7 Texas
20 British North America<1867|Canada
21 Newfoundland|Dominion of Newfoundland
31 the Bahamas|Bahamas
40 Cuba
42 the Dominican Republic|Dominican Republic
51 Jamaica|Jamaica (UK)
52 Trinidad and Tobago|Trinidad
53 Barbados
54 Dominica
55 Grenada
56 Saint Lucia
57 Saint Vincent and the Grenadines
58 Antigua and Barbuda
60 Saint Kitts and Nevis
70 Mexico
80 Belize|British Honduras
91 Honduras
92 El Salvador
93 Nicaragua
94 Costa Rica
95 Panama
96 the Panama Canal Zone
100 Colombia
101 Venezuela
110 British Guiana<1966|Guyana|British Guiana
115 Suriname|Dutch Guiana
130 Ecuador
135 Peru
140 Brazil|Kingdom of Brazil
145 Bolivia
150 Paraguay
155 Chile
160 Argentina
165 Uruguay
200 the United Kingdom|United Kingdom|United Kingdom of Great Britain and Ireland
205 Ireland
210 the Netherlands|Netherlands
211 Belgium
212 Luxembourg
220 France
221 Monaco
230 Spain
235 Portugal
240 Hanover
241 Anhalt
244 Brunswick
245 Bavaria
246 Bremen
247 Frankfurt
248 Hamburg
250 Hohenzollern
252 Lippe|Lippe-Detmold
253 Mecklenburg-Strelitz
254 Nassau
255 Prussia<1871|Germany|West Germany|Prussia|North German Confederation|German Empire|Germany (France)|Germany (French zone)|Germany (UK)|Germany (British zone)|Germany (USA)|Germany (American zone)|Germany (Soviet)|Germany (Soviet zone)
256 the Saar|Saar Protectorate
257 Oldenburg
260 West Germany|Germany (French zone)|Germany (British zone)|Germany (American zone)
261 Saxe-Weimar
265 East Germany|Germany (Soviet zone)
267 Baden
268 Schwarzburg-Sondershausen
269 Saxony
270 Schwarzburg-Rudolstadt
271 Württemberg
273 Electoral Hesse
275 the Grand Duchy of Hesse|Grand Duchy of Hesse
280 Mecklenburg-Schwerin
290 Poland
291 Danzig
300 Austria<1867|Austria-Hungary|Austrian Empire|Austria Hungary|Austro-Hungarian Empire
305 Austria-Hungary<1920|Austria|Austria Hungary|Austro-Hungarian Empire
310 Hungary|Austria Hungary|Austro-Hungarian Empire
315 Czechoslovakia
316 the Czech Republic|Czech Republic
317 Slovakia
325 Sardinia-Piedmont<1861|Italy|Kingdom of Italy|Kingdom of Sardinia
326 Trieste
327 the Papal States|Papal States
328 Vatican City
329 the Two Sicilies|Kingdom of the Two Sicilies
332 Modena
335 Parma
336 Lucca
337 Tuscany
338 Malta
339 Albania
341 Montenegro
343 Macedonia
344 Croatia
345 Serbia<1918|Yugoslavia<2003|Serbia|Yugoslavia|Serbia and Montenegro
346 Bosnia-Herzegovina|Bosnia and Herzegovina
347 Kosovo
349 Slovenia
350 Greece
351 Crete
352 Cyprus
355 Bulgaria
359 Moldova
360 Romania
365 the Russian Empire<1918|Soviet Russia<1923|the USSR<1992|Russia|Russian Empire|Soviet Russia|USSR
366 Estonia
367 Latvia
368 Lithuania
369 Ukraine
370 Belarus|Byelorussia|Byelarus
371 Armenia
372 Georgia
373 Azerbaijan
375 Finland|Grand Duchy of Finland
380 Sweden|Sweden–Norway
385 Norway
390 Denmark
395 Iceland
402 Cape Verde
403 São Tomé and Príncipe
404 Portuguese Guinea<1974|Guinea-Bissau|Portuguese Guinea|Guinea-Bissau (Portugal)
411 Spanish Guinea<1968|Equatorial Guinea|Spanish Guinea
412 Río Muni
413 Fernando Po
420 Gambia|Gambia, The|The Gambia
430 French West Africa
432 Mali|French Sudan
433 Senegal|Senegal (FR)
434 Dahomey<1975|Benin|Dahomey
435 Mauritania
436 Niger
437 Ivory Coast
438 French Guinea<1958|Guinea|French Guinea
439 Upper Volta<1984|Burkina Faso|Upper Volta
450 Liberia
451 Sierra Leone
452 the Gold Coast<1957|Ghana|Gold Coast|Gold Coast (GB)
460 German Togoland|Togoland
461 French Togoland<1960|Togo|French Togoland
462 British Togoland
470 German Cameroon|Kamerun
471 French Cameroon<1960|Cameroon|French Cameroon|French Cameroons
472 British Cameroons
475 Nigeria
480 French Equatorial Africa
481 Gabon
482 Ubangi-Shari<1960|the Central African Republic|Ubangi-Shari|Central African Republic
483 Chad
484 the French Congo<1960|Congo (Brazzaville)|Middle Congo|Congo (France)|Congo>1950
490 the Congo Free State<1908|the Belgian Congo<1960|Congo (Kinshasa)|Belgian Congo|Zaire|Zaire (Belgium)|Congo-Léopoldville|DR Congo
500 Uganda
501 British East Africa<1920|Kenya|British East Africa
510 German East Africa<1919|Tanganyika<1964|Tanzania|Tanganyika|German E. Africa (Tanganyika)|Tanzania, United Republic of
511 Zanzibar|Sultanate of Zanzibar|Sultinate of Zanzibar
515 Ruanda-Urundi
516 Burundi
517 Rwanda|Rwanda (Belgium)
520 Italian Somaliland<1960|Somalia|Italian Somaliland
521 British Somaliland
522 French Somaliland<1967|Djibouti|French Somaliland
530 Ethiopia|Abyssinia|Ethiopia (Italy)
531 Eritrea|Eritrea (Italy)
540 Angola|Angola (Portugal)
541 Mozambique|Mozambique (Portugal)|Portuguese East Africa
551 Northern Rhodesia<1964|Zambia|Northern Rhodesia
552 Southern Rhodesia<1980|Zimbabwe|Southern Rhodesia|Rhodesia
553 Nyasaland<1964|Malawi|Nyasaland
560 southern Africa<1910|South Africa|Union of South Africa
561 the Cape Colony|Cape Colony
562 Natal
563 the Transvaal|Transvaal
564 the Orange Free State|Orange Free State
565 South West Africa<1990|Namibia|South West Africa|German South-West Africa
570 Basutoland<1966|Lesotho|Basutoland
571 Bechuanaland<1966|Botswana|Bechuanaland
572 Swaziland
580 Madagascar|Madagascar (France)
581 the Comoros
590 Mauritius
591 the Seychelles
600 Morocco|Morocco (France)
601 Tangier
602 Spanish Morocco
605 Ifni
609 Spanish Sahara<1976|Western Sahara|Spanish Sahara|Rio De Oro
615 Algeria|Algeria (FR)|Algeria (France)
616 Tunisia
620 Libya|Libya (IT)|Italian Libya
625 Sudan|Anglo-Egyptian Sudan
626 South Sudan
630 Persia<1935|Iran|Persia
640 the Ottoman Empire<1923|Turkey|Ottoman Empire|Ottoman Sultanate|Republic of Turkey
645 Iraq|Mesopotamia
651 Egypt|United Arab Republic
652 Syria|Syria (France)
660 Lebanon
663 Transjordan<1949|Jordan|Transjordan
666 Palestine<1948|Israel|Mandatory Palestine|Mandatory Palestine (GB)
670 Nejd<1927|Saudi Arabia|Nejd|Arabia (Nejd)|Hejaz and Nejd
671 the Hejaz|Hejaz
672 Asir
673 Al-Hasa
678 North Yemen
679 Yemen
680 Aden<1967|South Yemen
681 Aden|Yemen (UK)
690 Kuwait
692 Bahrain
694 Qatar
696 the Trucial States<1971|the United Arab Emirates|United Arab Emirates|Trucial States|Trucial Oman
698 Oman|Muscat and Oman
700 Afghanistan
701 Turkmenistan
702 Tajikistan
703 Kyrgyzstan
704 Uzbekistan
705 Kazakhstan
710 China|Manchu Empire|Republic of China|Chinese Warlords|Chinese warlords
711 Manchuria
712 Mongolia
713 Taiwan
720 Hong Kong
721 Macau
730 Korea
731 North Korea|Korea (USSR)|Korea (Soviet zone)|Korea, Democratic People's Republic of
732 South Korea|Korea (USA)|Korea (American zone)|Korea, Republic of
740 Japan|Empire of Japan|Imperial Japan|Japan (USA)
741 the Ryukyu Islands
750 British India<1947|India|British Raj|British East India Company
751 French India
752 Portuguese India
760 Bhutan
761 Sikkim|Sikkim (Indian princely state)
770 Pakistan
771 Bangladesh
775 Burma<1989|Myanmar|Burma
780 Ceylon<1972|Sri Lanka|Ceylon
781 the Maldives
790 Nepal
800 Siam<1939|Thailand|Siam|Rattanakosin Kingdom
810 French Indochina|French Indo-China
811 Cambodia
812 Laos
815 Vietnam|Annam
816 North Vietnam<1976|Vietnam|North and South Vietnam
817 South Vietnam|North and South Vietnam
820 Malaya<1963|Malaysia|Malaya|Malaya and northern Borneo
821 the Malay States
822 the Unfederated Malay States
823 North Borneo
824 Sarawak
827 the Straits Settlements
830 Singapore
835 Brunei
840 the Philippines|Philippines
850 the Dutch East Indies<1949|Indonesia|Dutch East Indies|Netherlands Indies
851 Dutch New Guinea
860 Portuguese Timor<1975|East Timor
900 Australia
910 Papua New Guinea|Papua and New Guinea
911 Papua
912 German New Guinea
920 New Zealand
925 the Cook Islands
930 New Caledonia
935 the New Hebrides<1980|Vanuatu|New Hebrides
940 the Solomon Islands
945 the Gilbert and Ellice Islands|Gilbert and Ellice Islands
946 Kiribati
947 Tuvalu
950 Fiji
955 Tonga
960 French Polynesia
970 Nauru
980 Pacific islands<1947|the Pacific Islands Trust Territory
983 the Marshall Islands
985 Guam
986 Palau
987 Micronesia
990 Samoa|Western Samoa
991 American Samoa
1008 Florida|Florida (Spain)
1101 Quita Sueño Bank
1151 Easter Island|Rapa Nui
1163 the Falkland Islands
2249 Heligoland
2292 Kraków|Republic of Kraków
3353 the Dodecanese|Dodecanese Islands
3462 Herzegovina
4781 Lagos
4784 Northern Nigeria
5651 Walvis Bay|Walbis Bay
5812 Mayotte
5920 the British Indian Ocean Territory
7351 southern Sakhalin
7507 Kashmir
7693 Sindh
7712 the Tin Bigha corridor
8151 Cochinchina|Cochin China
8231 Labuan
9002 the Cocos Islands
9005 the Heard and McDonald Islands
9201 Tokelau
9321 Wallis and Futuna|Wallis and Futuna Islands
9452 Christmas Island
9720 Wake Island
9730 the Midway Islands
9750 Johnston Atoll
9760 Kingman Reef
9970 the French Southern Lands
9993 Bouvet Island
`

const called = {}
const names = {}
for (const line of PLACES.trim().split('\n')) {
  const [, code, rest] = line.match(/^(\d+) (.+)$/)
  const parts = rest.split('|')
  const now = parts.findIndex((p) => !/<\d+$/.test(p))
  called[code] = parts.slice(0, now + 1).map((p) => (p.includes('<') ? [p.split('<')[0], +p.split('<')[1]] : [p]))
  for (const part of parts.slice(now)) {
    const [name, from] = part.split('>')
    ;(names[name] ??= []).push(from ? [+code, +from] : [+code])
  }
}

// Land filed under the wrong number, by year, number and who got it. Spain ran Florida from
// Cuba; the Ionian Islands are filed as Slovenia and the Pamirs as Manchuria.
const MISFILED = { '1819 40 2': 1008, '1864 349 350': null, '1895 711 365': null }
// Sizes that can't be right, by year, loser and gainer: Germany gave Poland some 46,000 km² in
// 1919, not 420,000; Syria and Zanzibar have the size of the union they joined; Württemberg is
// over twice its size; Siam got back a strip in 1907, not the provinces it gave up.
const WRONG_SIZE = ['1919 255 290', '1958 652 651', '1964 511 510', '1871 271 255', '1907 220 800']

const [head, ...lines] = readFileSync(process.argv[2], 'utf8').trim().split(/\r?\n/).map((l) => l.split(','))
// "-9" and "." both mean nothing was recorded there.
const code = (value) => (value === '-9' || value === '.' ? null : +value)
const rows = lines.map((line) => {
  const at = Object.fromEntries(head.map((name, i) => [name, line[i]]))
  const filed = `${at.year} ${at.entity} ${at.gainer}`
  return {
    year: +at.year,
    to: code(at.gainer),
    from: code(at.loser),
    land: filed in MISFILED ? MISFILED[filed] : code(at.entity),
    // The coders wrote 1 km² for land whose size they couldn't find.
    km2: +at.area > 1 && !WRONG_SIZE.includes(`${at.year} ${at.loser} ${at.gainer}`) ? Math.round(+at.area) : null,
    ...(at.indep === '1' && { free: true }),
    ...(at.portion === '0' && !(filed in MISFILED) && { part: true }),
  }
}).filter((r) => r.to !== r.from) // The Emirates are listed twice as won from themselves.
rows.sort((a, b) => a.year - b.year)

for (const key of Object.keys(MISFILED))
  if (!lines.some((l) => key === `${l[0]} ${l[5]} ${l[2]}`)) throw new Error(`no row ${key} to refile`)
for (const key of WRONG_SIZE)
  if (!lines.some((l) => key === `${l[0]} ${l[10]} ${l[2]}`)) throw new Error(`no row ${key} to correct`)
const unnamed = new Set(rows.flatMap((r) => [r.to, r.from, r.land]).filter((c) => c !== null && !called[c]))
if (unnamed.size) throw new Error(`no name for place ${[...unnamed].join(', ')}`)
// Self-check against a handover every history book has: Romania's Southern Dobruja in 1940.
if (!rows.some((r) => r.year === 1940 && r.to === 355 && r.from === 360 && r.km2 === 7421))
  throw new Error('Bulgaria did not get Southern Dobruja in 1940: has the list changed shape?')

writeFileSync(join(PUBLIC, 'transfers.json'), JSON.stringify({ called, names, rows }))
console.log(`transfers.json: ${rows.length} transfers, ${rows[0].year}–${rows.at(-1).year}`)
