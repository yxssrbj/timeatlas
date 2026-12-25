// Corrects who held which province on the maps of 1914 to 1960, where Chronas has it wrong:
// states that had ended long before, colonies under the wrong power, land left to nobody.
// Each entry links what it rests on; src/provinces.test.ts checks the result. Disputed or
// occupied land is left as Chronas has it. Running it twice changes nothing.
//
//   node scripts/correct-rulers.mjs      (run by scripts/fetch-provinces.sh)
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const wiki = (title) => `https://en.wikipedia.org/wiki/${title}`
const ALL = [1914, 1920, 1930, 1938, 1945, 1960]
const from = (year) => ALL.filter((y) => y >= year)
const upTo = (year) => ALL.filter((y) => y <= year)

/** Chronas' names for ground they don't fit. Its owners are listed under its own names. */
export const RENAMED = { Adrar: 'Tiris Zemmour' } // wiki: Tiris_Zemmour_region; the real Adrar is 400 km south

const EAST_TURKEY = ['Sivas', 'Erzincan', 'Kayseri', 'Mush', 'Mus', 'Diyarbakir']
const AFGHAN = ['Kunduz', 'Jalalabad', 'Kabulistan', 'Bamyan', 'Gazni', 'Kandahar']
const GANGES = ['Varanasi', 'Lower Doab', 'Jaunpur', 'Kalpi', 'Bihar']
const AUSTRIAN = ['Ostmarch', 'Linz', 'Wien', 'Steiermark', 'Graz', 'Kärnten']
const SOVIET = 'Union of Soviet Socialist Republics'

/** `nth` picks one of several shapes of a name, counted from 0. */
const CORRECTIONS = [
  { land: EAST_TURKEY, years: from(1930), to: 'Turkey', source: wiki('Treaty_of_Lausanne') },
  { land: AFGHAN, years: upTo(1920), to: 'Emirate of Afghanistan', source: wiki('Emirate_of_Afghanistan') },
  { land: AFGHAN, years: from(1930), to: 'Kingdom of Afghanistan', source: wiki('Kingdom_of_Afghanistan') },
  { land: ['Khyber'], years: upTo(1945), to: 'United Kingdom', source: wiki('North-West_Frontier_Province') },
  { land: ['Khyber'], years: [1960], to: 'Pakistan', source: wiki('North-West_Frontier_Province') },
  { land: GANGES, years: upTo(1945), to: 'United Kingdom', source: wiki('Presidencies_and_provinces_of_British_India') },
  { land: GANGES, years: [1960], to: 'India', source: wiki('Presidencies_and_provinces_of_British_India') },
  { land: ['Kathiawar'], years: [1960], to: 'India', source: wiki('Saurashtra_(state)') },
  { land: ['Girnar'], years: [1960], to: 'India', source: wiki('Junagadh_State') },
  { land: ['Nagato', 'Dewa'], years: upTo(1945), to: 'Empire of Japan', source: wiki('Abolition_of_the_han_system') },
  { land: ['Nagato', 'Dewa'], years: [1960], to: 'Japan', source: wiki('Abolition_of_the_han_system') },
  { land: ['Petén'], years: ALL, to: 'Guatemala', source: wiki('Petén_Department') },
  { land: ['Qaraqalpak', 'Urgench', 'Gurganj', 'Khiva'], years: from(1930), to: SOVIET, source: wiki("Khorezm_People's_Soviet_Republic") },
  { land: ['North Urals'], years: from(1930), to: SOVIET, source: wiki('Soviet_Union') },
  { land: ['Tannu Tuva'], years: [1914], to: 'Russia', source: wiki('Uryankhay_Krai') },
  { land: ['Maragheh'], years: [1938, 1960], to: 'Iran', source: wiki('Pahlavi_Iran') },

  { land: ['Moravia', 'Ersekujvar', 'Carpathia', 'Presburg'], years: [1920, 1930], to: 'Czechoslovakia', source: wiki('Treaty_of_Saint-Germain-en-Laye_(1919)') },
  { land: ['Moravia', 'Presburg'], years: [1938], to: 'Czechoslovakia', source: wiki('Occupation_of_Czechoslovakia_(1938–1945)') }, // taken in March 1939
  { land: AUSTRIAN, years: [1920, 1930], to: 'Austria', source: wiki('Treaty_of_Saint-Germain-en-Laye_(1919)') },
  { land: AUSTRIAN, years: [1938], to: 'ALEMANIA NAZImo', source: wiki('Anschluss') },
  { land: ['Krain', 'Slavonia', 'Croatia'], years: [1920, 1930, 1938], to: 'Yugoslavia', source: wiki('Treaty_of_Saint-Germain-en-Laye_(1919)') },
  { land: ['Nis'], nth: 0, years: [1914], to: 'Serbia', source: wiki('Niš') },
  { land: ['Nis'], nth: 0, years: from(1920), to: 'Yugoslavia', source: wiki('Niš') },
  { land: ['Nis'], nth: 1, years: ALL, to: 'Bulgaria', source: wiki('Kyustendil') },

  { land: ['Northwest Territories', 'North Quebec', 'Weagamow', 'Secwepemc', 'Okanagan', 'Kespek', 'Acadia', 'Eskikewakik', 'Kespukwitk'], years: ALL, to: 'Canada', source: wiki('Canadian_Confederation') },
  { land: ['Chaco Boreal', 'Melodia'], years: [1938], to: 'Paraguay', source: wiki('Chaco_War') },

  { land: ['Lunda', 'Moxico'], years: [1914], to: 'Portugal', source: wiki('Portuguese_Angola') },
  { land: ['Mbamba'], years: [1914], to: 'Belgium', source: wiki('Belgian_Congo') },
  { land: ['Bardera', 'Kismayo'], years: [1914, 1920], to: 'United Kingdom', source: wiki('Jubaland') }, // Italy's from 1925
  { land: ['Haud'], years: [1930], to: 'Ethiopia', source: wiki('Haud') }, // Italy's from 1936
  { land: ['Fernando Po'], years: upTo(1930), to: 'Kingdom of spain', source: wiki('Spanish_Guinea') },
  { land: ['Fernando Po'], years: from(1938), to: 'SPANISH STATE', source: wiki('Spanish_Guinea') },
  // Italy lost its African colonies in the war, and the Allies ran them.
  { land: ['Massawa', 'Hamasien', 'Mendefera', 'Tajura'], years: [1945], to: 'United Kingdom', source: wiki('British_Military_Administration_(Eritrea)') },
  { land: ['Hafun', 'Qardho', 'Garoowe', 'Mayertern', 'Hobyo', 'El Buur', 'Meregh', 'Beledweyne', 'Ajuuraan', 'Warsheikh', 'Afgooye', 'Mogadishu', 'Bardera', 'Merca', 'Barawa', 'Kismayo', 'Bosaso'], years: [1945], to: 'United Kingdom', source: wiki('British_Military_Administration_(Somaliland)') },
  { land: ['Darnah', 'Cyrenaica', 'Bardiyah', 'Central Sahara', 'Zuwarah', 'Tripolitania', 'Thubaqt', 'Sirt'], years: [1945], to: 'United Kingdom', source: wiki('Allied_administration_of_Libya') },
  { land: ['Jufra', 'Sabha', 'Ghat', 'Tajarhi', 'Ghadames'], years: [1945], to: 'France', source: wiki('Fezzan-Ghadames_Military_Territory') },

  { land: ['Asmat'], years: [...upTo(1938), 1960], to: 'Netherlands', source: wiki('Dutch_New_Guinea') },
  { land: ['Sumbawa'], years: [1914, 1920], to: 'Netherlands', source: wiki('Dutch_East_Indies') },
  { land: ['West Timor'], years: upTo(1938), to: 'Netherlands', source: wiki('West_Timor') },
  { land: ['West Timor'], years: [1960], to: 'Indonesia', source: wiki('West_Timor') },
  { land: ['Madang', 'Lae'], years: [1960], to: 'Australia', source: wiki('Territory_of_Papua_and_New_Guinea') },
]

const file = (name) => fileURLToPath(new URL(`../public/${name}`, import.meta.url))
const read = (name) => JSON.parse(readFileSync(file(name), 'utf8'))

function correct() {
  const topo = read('provinces.json')
  const shapes = Object.values(topo.objects)[0].geometries
  for (const { properties: p } of shapes) p.name = RENAMED[p.name] ?? p.name
  const holdings = read('rulers.json')
  let moved = 0
  for (const { land, nth, years, to } of CORRECTIONS) {
    for (const year of years) {
      const row = holdings.held[year]
      // Several rulers can share a name; the one that held land that year is meant.
      const count = new Map()
      for (const slot of row) if (holdings.rulers[slot - 1]?.[0] === to) count.set(slot, (count.get(slot) ?? 0) + 1)
      const slot = [...count].sort((a, b) => b[1] - a[1])[0]?.[0]
      if (!slot) throw new Error(`${year}: no ruler called ${to} to give ${land.join(', ')}`)
      for (const name of land) {
        const seats = shapes.flatMap(({ properties: p }, i) => (p.name === name ? [i] : []))
        const chosen = nth === undefined ? seats : seats.slice(nth, nth + 1)
        if (!chosen.length) throw new Error(`no province called ${name}`)
        for (const i of chosen) if (row[i] !== slot) (row[i] = slot), moved++
      }
    }
  }
  writeFileSync(file('provinces.json'), JSON.stringify(topo))
  writeFileSync(file('rulers.json'), JSON.stringify(holdings))
  console.log(`rulers.json: ${moved} owners corrected`)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) correct()
