/** Which names a war's side goes by on the map, checked by hand. The left names are how
 *  Wikidata and Correlates of War write a side; the right ones are the map's names for land
 *  that side governed, tried in order, since a realm's name changes from survey to survey.
 *
 *  Only states are here. A party, a rebel army, a colony's troops, a person or half of a
 *  divided country is not the country, so it lights nothing: matching on shared words once
 *  gave Somalia for "African Union Mission to Somalia". Unsure means left out. */
const SAME: [sides: string[], realms: string[]][] = [
  // Britain, France, Iberia, the Low Countries
  [['Kingdom of England'], ['England', 'England and Ireland']],
  [['Kingdom of Scotland'], ['Scotland']],
  [['United Kingdom', 'United Kingdom of Great Britain and Ireland', 'Kingdom of Great Britain', 'British Empire'], ['United Kingdom of Great Britain and Ireland', 'United Kingdom', 'England and Ireland']],
  [['Kingdom of France', 'French First Republic', 'First French Empire', 'Bourbon Restoration in France', 'July Monarchy', 'French Second Republic', 'Second French Empire', 'French Third Republic', 'French Fourth Republic', 'French colonial empire'], ['France']],
  [['Kingdom of Spain', 'Habsburg Spain', 'Hispanic Monarchy', 'Spanish Empire', 'First Spanish Republic', 'Spain under the Restoration', 'Francoist Spain'], ['Spain']],
  [['Kingdom of Navarre'], ['Navarre']],
  [['Kingdom of Portugal', 'Portuguese Empire', 'United Kingdom of Portugal, Brazil and the Algarves'], ['Portugal']],
  [['Dutch Republic', 'Dutch Empire', 'Kingdom of the Netherlands', 'United Kingdom of the Netherlands'], ['Dutch Republic', 'Netherlands']],

  // The north and east of Europe
  [['Denmark–Norway', 'Denmark'], ['Denmark-Norway', 'Denmark']],
  [['Sweden', 'Swedish Empire', 'history of Sweden (1523–1611)'], ['Sweden', 'Sweden–Norway']],
  [['Polish–Lithuanian Commonwealth', 'Crown of the Kingdom of Poland', 'Grand Duchy of Lithuania'], ['Polish–Lithuanian Commonwealth', 'Poland-Lithuania']],
  [['Second Polish Republic'], ['Poland']],
  [['Republic of Lithuania'], ['Lithuania']],
  [['Tsardom of Russia', 'Russian State', 'Russian Empire', 'Russia'], ['Russia', 'Russian Empire', 'Tsardom of Muscovy', 'Grand Duchy of Moscow']],
  // The 1930 survey draws the whole Soviet Union under the name White Russia.
  [['Soviet Union', 'USSR', 'Russian Soviet Federative Socialist Republic'], ['USSR', 'White Russia']],
  [['Democratic Republic of Georgia'], ['Georgia']],
  [['First Republic of Armenia'], ['Armenia']],
  [['Azerbaijan Soviet Socialist Republic'], ['Azerbaijan']],

  // The middle of Europe and Italy
  [['Germany', 'German Empire', 'German Reich', 'Nazi Germany'], ['Germany', 'German Empire']],
  [['Kingdom of Prussia', 'Brandenburg-Prussia'], ['Prussia']],
  [['Kingdom of Bavaria'], ['Bavaria']],
  [['Kingdom of Württemberg'], ['Württemberg']],
  [['Grand Duchy of Baden'], ['Baden']],
  [['Electorate of Hanover'], ['Hanover']],
  [['Electorate of Saxony'], ['Saxony']],
  [['Habsburg monarchy', 'Austrian Empire', 'Austria', 'Austria–Hungary'], ['Austria', 'Austrian Empire', 'Austria Hungary', 'Austro-Hungarian Empire']],
  [['Kingdom of Hungary', 'First Hungarian Republic', 'Hungarian Soviet Republic'], ['Hungary', 'Imperial Hungary']],
  [['First Czechoslovak Republic'], ['Czechoslovakia']],
  [['Italy', 'Kingdom of Italy', 'Fascist Italy'], ['Italy', 'Kingdom of Italy']],
  [['Duchy of Savoy'], ['Savoy', 'Sardinia-Piedmont']],
  [['Kingdom of Sardinia', 'Sardinia/Piedmont'], ['Kingdom of Sardinia', 'Sardinia-Piedmont']],
  [['Republic of Venice'], ['Venice']],
  [['Republic of Genoa'], ['Genoa']],
  [['Republic of Florence'], ['Florence']],
  [['Grand Duchy of Tuscany'], ['Tuscany', 'Florence']],
  [['Duchy of Milan'], ['Milan']],
  [['Duchy of Parma and Piacenza'], ['Parma']],
  [['Kingdom of Naples'], ['Naples']],
  [['Kingdom of Sicily'], ['Sicily']],
  [['Two Sicilies'], ['Kingdom of the Two Sicilies']],

  // The Balkans and the Ottoman world
  [['Ottoman Empire', 'Turkey'], ['Turkey', 'Republic of Turkey', 'Ottoman Empire', 'Ottoman Sultanate']],
  [['Kingdom of Greece'], ['Greece']],
  [['Kingdom of Romania'], ['Romania']],
  [['Principality of Bulgaria', 'Kingdom of Bulgaria'], ['Bulgaria']],
  [['Principality of Serbia', 'Kingdom of Serbia', 'Republic of Serbia'], ['Serbia']],
  [['Principality of Montenegro', 'Kingdom of Montenegro'], ['Montenegro']],
  [['Bosnia', 'Republic of Bosnia and Herzegovina'], ['Bosnia and Herzegovina']],
  [['Albanian Kingdom', 'Kingdom of Albania in personal union with Italy'], ['Albania']],
  [['Mamluk Sultanate of Egypt'], ['Mamluke Sultanate']],
  [['Egypt eyalet', 'Khedivate of Egypt', 'Kingdom of Egypt'], ['Egypt']],
  [['Regency of Algiers'], ['Algiers']],
  [['Beylik of Tunis'], ['Tunis']],
  [['Tripoli eyalet'], ['Tripolitania']],
  [['Sharifian Empire'], ['Morocco']],
  [['Kingdom of Iraq', "Ba'athist Iraq", 'federal government of Iraq'], ['Iraq']],
  [['Kingdom of Yemen', 'Yemen Arab Republic'], ['Yemen']],
  [['history of Libya under Muammar Gaddafi'], ['Libya']],

  // Africa
  [['Ethiopia', 'Ethiopian Empire'], ['Ethiopia', 'Abyssinia', 'Ethiopia (Italy)']],
  [['Adal Sultanate'], ['Adal']],
  [['Ashanti Empire'], ['Asante']],
  [['Benin Empire'], ['Benin']],
  [['Oyo Empire'], ['Oyo']],
  [['Ibadan Republic'], ['Ibadan']],
  [['Kanem-Bornu Empire'], ['Kanem-Bornu']],
  [['Zulu Kingdom'], ['Zulu', 'Zululand']],
  [['South African Republic'], ['Transvaal']],
  [['South Africa'], ['South Africa', 'Union of South Africa']],
  // The map keeps the name Zaire throughout; its "Congo" is the republic across the river.
  [['Democratic Republic of the Congo'], ['Zaire']],
  [['Republic of the Congo'], ['Congo']],
  [['Tanzania'], ['Tanzania, United Republic of']],
  [["People's Republic of Mozambique"], ['Mozambique']],

  // Asia and the Pacific
  [['Safavid Iran'], ['Safavid Empire']],
  [['Qajar Iran', 'Qajar dynasty'], ['Persia']],
  [['Durrani Empire', 'Emirate of Afghanistan', 'Kingdom of Afghanistan', 'Democratic Republic of Afghanistan'], ['Afghanistan']],
  [['Maratha Empire'], ['Maratha', 'Maratha Confederacy']],
  [['Kingdom of Mysore'], ['Mysore']],
  [['Hyderabad State', 'Nizam of Hyderabad'], ["Nizam's Dominions"]],
  [['Kingdom of Thiruvithamkoor'], ['Travancore']],
  [['Bijapur Sultanate'], ['Bijapur']],
  [['Ahmadnagar Sultanate'], ['Ahmadnagar']],
  [['Vijayanagara Empire'], ['Vijayanagara']],
  [['Carnatic state'], ['Carnatic']],
  [['Kingdom of Kandy'], ['Kandy']],
  [['Kingdom of Nepal'], ['Nepal']],
  [['East India Company'], ['British East India Company']],
  [['Dominion of India'], ['India']],
  [['Dominion of Pakistan'], ['Pakistan']],
  [['Konbaung dynasty', 'Union of Burma (1948–1962)'], ['Burma']],
  [['Ayutthaya Kingdom'], ['Ayutthaya']],
  [['Siam', 'Thailand'], ['Thailand', 'Rattanakosin Kingdom', 'Siam', 'Ayutthaya']],
  [['Kingdom of Cambodia', 'Post-Angkor Cambodia'], ['Cambodia']],
  [['Kingdom of Laos'], ['Laos']],
  [['Bruneian Sultanate'], ['Brunei']],
  [['Ming dynasty'], ['Ming Chinese Empire']],
  [['Qing dynasty'], ['Manchu Empire', 'Qing Empire']],
  [['China'], ['China', 'Manchu Empire', 'Qing Empire', 'Ming Chinese Empire']],
  [["People's Republic of China", 'China (PRC)'], ['China']],
  [['Taiwan (ROC)'], ['Taiwan']],
  [['Joseon'], ['Korea']],
  [['North Korea'], ["Korea, Democratic People's Republic of"]],
  [['South Korea'], ['Korea, Republic of']],
  [['Japan', 'Empire of Japan'], ['Japan', 'Imperial Japan', 'Empire of Japan']],
  [['Dominion of New Zealand'], ['New Zealand']],
  // Written five ways across the surveys, one of them with its letter lost.
  [['Māori'], ['Māori', 'M?ori', 'Maori', 'Maoris']],

  // The Americas
  [['United States', 'United States of America'], ['United States', 'United States of America']],
  [['Second Federal Republic of Mexico'], ['Mexico']],
  [['United States of Colombia'], ['Colombia']],
  [['Brazil', 'Empire of Brazil'], ['Brazil', 'Kingdom of Brazil']],
  [['Argentine Confederation'], ['Argentina']],
  [['Oriental State of Uruguay'], ['Uruguay']],
  [['Massachusetts Bay Colony'], ['Massachusetts Bay']],
  [['Province of South Carolina'], ['South Carolina']],
  [['Arapaho people'], ['Arapaho']],
  [['Cheyennes'], ['Cheyenne']],
]

/** The map's names for a side, in the order to try them. */
export const ON_MAP = new Map(SAME.flatMap(([sides, realms]) => sides.map((side) => [side, realms] as const)))
