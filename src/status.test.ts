import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { nearestSnapshot } from './borders.ts'
import { FIRST, STATUS, statusOf } from './status.ts'

const read = (file: string) => JSON.parse(readFileSync(new URL(`../public/borders/${file}`, import.meta.url), 'utf8'))
const surveys: number[] = read('index.json')
const maps = new Map(
  surveys.map((y) => [
    y,
    (Object.values(read(`${y}.json`).objects)[0] as any).geometries
      .filter((g: any) => g.type && g.properties.NAME)
      .map((g: any) => ({ NAME: g.properties.NAME, SUBJECTO: g.properties.SUBJECTO || g.properties.NAME })),
  ]),
)

/** Year of independence, from ICOW Colonial History 1.1 (Paul Hensel). Egypt is from Gleditsch
 *  and Ward's list, Russia, Morocco and Tunisia from the Correlates of War state list. */
const INDEPENDENT: Record<string, number> = {
  Afghanistan: 1919, Algeria: 1962, 'Algeria (France)': 1962, Angola: 1975, 'Angola (Portugal)': 1975,
  Annam: 1954, 'Antigua and Barbuda': 1981, Armenia: 1991, Azerbaijan: 1991, Bahamas: 1973,
  Bangladesh: 1971, Barbados: 1966, 'Belgian Congo': 1960, Belize: 1981, Benin: 1960,
  'Bosnia and Herzegovina': 1992, Botswana: 1966, 'British Raj': 1947, Brunei: 1984, 'Burkina Faso': 1960,
  Burma: 1948, Burundi: 1962, Byelarus: 1991, Cambodia: 1953, Cameroon: 1960,
  'Central African Republic': 1960, Ceylon: 1948, Chad: 1960, 'Cochin China': 1954, Congo: 1960,
  'Congo (France)': 1960, Croatia: 1991, Cyprus: 1960, 'Cyraneica (UK Lybia)': 1951,
  'Czech Republic': 1993, Djibouti: 1977, Dominica: 1978, 'Dutch East Indies': 1949, Egypt: 1922,
  'Equatorial Guinea': 1968, Eritrea: 1993, 'Eritrea (Italy)': 1993, 'Fezzan (Frech Lybia)': 1951,
  Fiji: 1970, 'French Cameroons': 1960, 'French Somaliland': 1977, Gabon: 1960, 'Gambia, The': 1965,
  Georgia: 1991, Ghana: 1957, 'Gold Coast': 1957, Grenada: 1974, Guinea: 1958, 'Guinea-Bissau': 1974,
  'Guinea-Bissau (Portugal)': 1974, Guyana: 1966, Iceland: 1944, India: 1947, Indonesia: 1949, Iraq: 1932,
  Ireland: 1922, Israel: 1948, 'Italian Somaliland': 1960, 'Ivory Coast': 1960, Jamaica: 1962,
  'Jamaica (UK)': 1962, Jordan: 1946, Kazakhstan: 1991, Kenya: 1963, 'Korea (USA)': 1948,
  'Korea (USSR)': 1948, "Korea, Democratic People's Republic of": 1948, 'Korea, Republic of': 1948,
  Kuwait: 1961, Kyrgyzstan: 1991, Laos: 1953, Lebanon: 1943, Lesotho: 1966, Libya: 1951,
  'Libya (IT)': 1951, Macedonia: 1991, Madagascar: 1960, 'Madagascar (France)': 1960, Malawi: 1964,
  Malaysia: 1957, Mali: 1960, Malta: 1964, 'Mandatory Palestine (GB)': 1948, Mauritania: 1960,
  Moldova: 1991, Mongolia: 1921, Montenegro: 2006, Morocco: 1956, 'Morocco (France)': 1956,
  Mozambique: 1975, 'Mozambique (Portugal)': 1975, Namibia: 1990, 'New Hebrides': 1980, Niger: 1960,
  Nigeria: 1960, 'Northern Rhodesia': 1964, Nyasaland: 1964, Pakistan: 1947, 'Papua New Guinea': 1975,
  Philippines: 1946, Qatar: 1971, Rhodesia: 1965, Russia: 1991, Rwanda: 1962, 'Rwanda (Belgium)': 1962,
  'Saint Kitts and Nevis': 1983, 'Saint Lucia': 1979, 'Saint Vincent and the Grenadines': 1979,
  Samoa: 1962, 'Saudi Arabia': 1926, Senegal: 1960, 'Sierra Leone': 1961, Slovakia: 1993, Slovenia: 1991,
  Somalia: 1960, 'South Sudan': 2011, 'Southern Cameroon': 1960, 'Southern Rhodesia': 1965,
  'Spanish Guinea': 1968, 'Sri Lanka': 1948, Sudan: 1956, Suriname: 1975, Swaziland: 1968, Syria: 1946,
  'Syria (France)': 1946, Taiwan: 1949, Tajikistan: 1991, 'Tanzania, United Republic of': 1961,
  Togo: 1960, Tonga: 1970, Tonkin: 1954, Trinidad: 1962, 'Tripolitana (UK Lybia)': 1951,
  'Trucial Oman': 1971, Tunisia: 1956, Turkmenistan: 1991, Uganda: 1962, Ukraine: 1991,
  'United Arab Emirates': 1971, Uzbekistan: 1991, Vietnam: 1954, 'White Russia': 1991, Zaire: 1960,
  'Zaire (Belgium)': 1960, Zambia: 1964, Zimbabwe: 1965,
}

/** Years a state was gone or occupied, from the Correlates of War state list. Gaps that lie
 *  inside 1939 to 1945 are left out: wartime occupations are not shown. */
const GONE: Record<string, [number, number]> = {
  Haiti: [1918, 1934], 'Dominican Republic': [1918, 1924], Germany: [1945, 1990], Austria: [1938, 1955],
  Estonia: [1940, 1991], Latvia: [1940, 1991], Lithuania: [1940, 1991], Syria: [1958, 1961],
  'Ethiopia (Italy)': [1936, 1941], 'Japan (USA)': [1945, 1952],
}

/** States of their own for a while before the independence that the dataset gives. */
const EARLIER: Record<string, [number, number]> = {
  Armenia: [1918, 1920], Azerbaijan: [1918, 1920], Georgia: [1918, 1921], Ukraine: [1918, 1920],
  Syria: [1918, 1920], 'Syria (France)': [1918, 1920],
}

test('no country is shown as independent before it was, or after it stopped', () => {
  const wrong: string[] = []
  for (let year = FIRST; year <= 2023; year++)
    for (const realm of maps.get(nearestSnapshot(year, surveys))) {
      const now = statusOf(realm, year)
      const [from, to] = EARLIER[realm.NAME] ?? [0, 0]
      const [lost, back] = GONE[realm.NAME] ?? [0, 0]
      const own = (year >= (INDEPENDENT[realm.NAME] ?? 0) || (year >= from && year < to)) && !(year >= lost && year < back)
      // Two states in one shape, or a merged one, is said in a note instead of a ruler.
      if (!own && !now.under.length && !now.note) wrong.push(`${realm.NAME} in ${year}`)
    }
  assert.deepEqual(wrong, [])
})

test('no country is shown under a ruler after its independence', () => {
  const wrong: string[] = []
  for (let year = FIRST; year <= 2023; year++)
    for (const realm of maps.get(nearestSnapshot(year, surveys))) {
      const now = statusOf(realm, year)
      const [lost, back] = GONE[realm.NAME] ?? [0, 0]
      if (year >= (INDEPENDENT[realm.NAME] ?? Infinity) && !(year >= lost && year < back) && now.under.length)
        wrong.push(`${realm.NAME} in ${year}, under ${now.under}`)
    }
  assert.deepEqual(wrong, [])
})

test('every period of the table is in order and rests on an article', () => {
  const drawn = new Set([...maps.values()].flat().flatMap((r) => [r.NAME, r.SUBJECTO]))
  for (const [name, periods] of Object.entries(STATUS)) {
    assert.ok(drawn.has(name), `${name} is on no map`)
    const ends = periods.map((p) => p.to ?? Infinity)
    assert.deepEqual(ends, [...ends].sort((a, b) => a - b), `${name}: out of order`)
    assert.equal(ends.filter((e) => e === Infinity).length, 1, `${name}: needs one last period`)
    for (const p of periods) if (p.under || p.note) assert.ok(p.page, `${name}, ${p.name}: no article`)
  }
})

test('the label follows the chosen year, not the survey', () => {
  const israel = { NAME: 'Israel', SUBJECTO: 'Israel' }
  assert.deepEqual(
    [1946, 1948].map((y) => statusOf(israel, y)).map((s) => [s.name, ...s.under]),
    [['Mandatory Palestine', 'United Kingdom'], ['Israel']],
  )
  // No entry: the map's own words stand, with the ruler by its name of that year.
  const somaliland = { NAME: 'British Somaliland', SUBJECTO: 'United Kingdom of Great Britain and Ireland' }
  assert.deepEqual(statusOf(somaliland, 1930).under, ['United Kingdom'])
  assert.deepEqual(statusOf({ NAME: 'France', SUBJECTO: 'France' }, 1930), {
    name: 'France', under: [], how: 'under', page: undefined, note: undefined,
  })
  // The survey calls one ruler by two names, which doesn't make it its own subject.
  assert.deepEqual(statusOf({ NAME: 'United States', SUBJECTO: 'USA' }, 1950).under, [])
  // A new name opens its own article, not the one matched to the map's old name.
  assert.equal(statusOf({ NAME: 'Nyasaland', SUBJECTO: 'Nyasaland' }, 1970).page, 'Malawi')
  // Before 1918 the table has nothing to say.
  assert.equal(statusOf({ NAME: 'Congo', SUBJECTO: 'Congo' }, 1600).name, 'Congo')
})
