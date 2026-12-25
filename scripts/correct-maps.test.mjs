import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { geoArea, geoBounds, geoContains } from 'd3-geo'
import { feature } from 'topojson-client'
import { fixWinding } from '../src/borders.ts'

const years = JSON.parse(readFileSync(new URL('../public/borders/index.json', import.meta.url), 'utf8'))
const shapes = Object.fromEntries(
  years.map((year) => {
    const topo = JSON.parse(readFileSync(new URL(`../public/borders/${year}.json`, import.meta.url), 'utf8'))
    const all = feature(topo, Object.values(topo.objects)[0]).features.filter((f) => f.geometry && geoArea(f) > 0)
    return [year, all.map((f) => ({ f: fixWinding(f), box: geoBounds(f) }))]
  }),
)
const at = (year, [x, y]) =>
  shapes[year]
    .filter(({ f, box: [[w, s], [e, n]] }) => y >= s && y <= n && (w > e || (x >= w && x <= e)) && geoContains(f, [x, y]))
    .map(({ f: { properties: p } }) => (p.SUBJECTO && p.SUBJECTO !== p.NAME ? `${p.NAME}, under ${p.SUBJECTO}` : p.NAME))

test('places the source got wrong are in the right country', () => {
  const right = [
    ['Königsberg', [20.6, 54.6], { 1920: 'East Prussia, under Germany', 1930: 'East Prussia, under Germany', 1938: 'Germany', 1945: 'USSR' }],
    ['Allenstein', [20.8, 53.8], { 1930: 'East Prussia, under Germany', 1938: 'Germany', 1945: 'Poland' }],
    ['Nicosia', [33.2, 35.1], { 1920: 'Cyprus, under United Kingdom', 1930: 'Cyprus, under United Kingdom', 1938: 'Cyprus, under United Kingdom', 1945: 'Cyprus, under United Kingdom', 1960: 'Cyprus' }],
    ['Mecca', [40, 21.4], { 1938: 'Saudi Arabia' }],
    ['Riyadh', [46.7, 24.7], { 1938: 'Saudi Arabia' }],
    ['Hail', [41.7, 27.5], { 1938: 'Saudi Arabia' }],
    ['Sanaa', [44.2, 15.4], { 1920: 'Yemen', 1930: 'Yemen', 1938: 'Yemen' }],
    ['Mukalla', [49, 14.9], { 1920: 'Yemen (UK), under United Kingdom', 1930: 'Yemen (UK), under United Kingdom', 1938: 'Yemen (UK), under United Kingdom' }],
    ['Cork', [-8.6, 52], { 1920: 'Ireland', 1930: 'Ireland', 1938: 'Ireland' }],
    ['Belfast', [-6.3, 54.6], { 1930: 'United Kingdom of Great Britain and Ireland', 1938: 'United Kingdom', 1945: 'United Kingdom', 1960: 'United Kingdom', 1994: 'United Kingdom', 2012: 'United Kingdom' }],
    ['Baghdad', [44.4, 33.3], { 1920: 'Iraq', 1930: 'Iraq', 1938: 'Iraq' }],
    ['Amman', [36.2, 31.9], { 1930: 'Jordan', 1938: 'Jordan' }],
    ['Kuwait', [47.7, 29.3], { 1930: 'Kuwait', 1938: 'Kuwait' }],
    ['Jaffa', [34.9, 32], { 1938: 'Mandatory Palestine (GB), under United Kingdom of Great Britain and Ireland', 1945: 'Israel' }],
    ['Hebron', [35.1, 31.5], { 1945: 'West Bank', 1960: 'West Bank', 1994: 'West Bank', 2012: 'West Bank' }],
    ['Khan Yunis', [34.32, 31.38], { 1945: 'Gaza', 1960: 'Gaza', 1994: 'Gaza', 2012: 'Gaza' }],
    ['Phnom Penh', [104.9, 11.6], { 1938: 'Cambodia, under France' }],
    ['Saigon', [106.6, 10.9], { 1938: 'Cochin China, under France' }],
    ['Georgetown', [-58.5, 6.3], { 1945: 'Guyana, under United Kingdom' }],
    ['Cairo', [31, 29.8], { 1945: 'Egypt' }],
    ['Moscow', [37.6, 55.7], { 1930: 'USSR' }],
    ['Taipei', [121.4, 24.9], { 1994: 'Taiwan' }],
    ['southern Sakhalin', [142.8, 47], { 1994: 'Russia', 2012: 'Russia' }],
    ['Willemstad', [-69, 12.2], { 2012: 'Curaçao, under Netherlands' }],
    ['Bern', [7.6, 46.8], { 1994: 'Switzerland', 2012: 'Switzerland' }],
    ['Kinshasa', [16, -5], { 2012: 'Zaire' }],
  ]
  for (const [place, point, years] of right)
    for (const [year, realm] of Object.entries(years)) assert.deepEqual(at(year, point), [realm], `${place} in ${year}`)
})

test('Corsica is Genoese until France bought it in 1768, and French since', () => {
  for (const year of years)
    for (const [place, point] of [['Ajaccio', [8.9, 41.95]], ['Bastia', [9.4, 42.5]], ['Sartène', [9, 41.7]]])
      assert.deepEqual(at(year, point), [year < 1768 ? 'Genoa' : 'France'], `${place} in ${year}`)
  // Its neighbours keep their own islands.
  assert.deepEqual(at(2012, [9.1, 40.1]), ['Italy'], 'Sardinia')
  assert.deepEqual(at(2012, [10.25, 42.78]), ['Italy'], 'Elba')
})

test('islands belong to who held them, not to the nearest coast', () => {
  const danish = /^(Kalmar Union|Denmark-Norway|Denmark)$/
  const uk = 'United Kingdom of Great Britain and Ireland'
  for (const year of years) {
    for (const [place, point] of [['Copenhagen', [12.1, 55.6]], ['Funen', [10.4, 55.3]], ['Aalborg', [9.9, 57]]])
      assert.match(at(year, point).join(), danish, `${place} in ${year}`)
    // Never Saudi or Ottoman ground: until Natural Earth draws it, no map of ours says who held it.
    assert.deepEqual(at(year, [50.55, 26.05]).filter(Boolean), year < 1994 ? [] : ['Bahrain'], `Bahrain in ${year}`)
  }
  // Being alone nearby doesn't make a country the owner: these are French, Kuwaiti, Philippine.
  for (const year of years.filter((y) => y >= 1871)) {
    assert.doesNotMatch(at(year, [-56.33, 47.04]).join(), /Canada|Newfoundland/, `Saint-Pierre in ${year}`)
    assert.doesNotMatch(at(year, [48.2, 29.8]).join(), /Iraq|Mesopotamia/, `Bubiyan in ${year}`)
    assert.doesNotMatch(at(year, [120.05, 5.2]).join(), /Malaysia|Malaya/, `Tawi-Tawi in ${year}`)
  }
  const right = [
    ['Corfu', [19.85, 39.6], { 1500: 'Venice', 1715: 'Venice', 1815: undefined, 1871: 'Greece' }],
    ['Chios', [26.05, 38.4], { 1500: undefined, 1530: undefined, 1600: 'Ottoman Empire', 1914: 'Greece' }],
    ['Malta', [14.4, 35.9], { 1650: undefined, 1815: uk, 1920: uk, 1960: 'United Kingdom', 1994: 'Malta' }],
    ['Kunashir', [146, 44.2], { 1938: 'Empire of Japan', 1945: 'USSR', 1960: 'USSR', 1994: 'Russia' }],
    ['Curaçao', [-68.95, 12.17], { 1945: 'Netherlands Antilles', 1960: undefined }],
    ['Aruba', [-69.97, 12.5], { 1938: 'Netherlands Antilles', 1960: undefined, 2012: 'Aruba, under Netherlands' }],
    ['Falklands', [-58.8, -51.7], { 1914: undefined, 1994: 'United Kingdom', 2012: 'United Kingdom' }],
    ['New Caledonia', [165.2, -21.2], { 1994: 'France', 2012: 'France' }],
    ['Nordaustlandet', [23, 79.8], { 1650: 'Denmark-Norway', 1700: 'Denmark-Norway' }],
    ['Tallinn', [24.8, 59.2], { 1600: 'Sweden', 1650: 'Sweden' }],
    ['Haapsalu', [23.8, 58.9], { 1600: 'Sweden' }],
    ['Courland', [22, 57], { 1530: 'Poland-Lithuania', 1600: 'Poland-Lithuania' }],
    ['Anticosti', [-63, 49.5], { 1871: 'Canada', 1938: 'Canada', 2012: 'Canada' }],
    ['Andros', [-78, 24.6], { 1994: 'Bahamas', 2012: 'Bahamas' }],
    ['Jamaica', [-77.4, 18.15], { 1700: 'England and Ireland', 1783: 'United Kingdom, under UK', 1815: 'United Kingdom', 1871: uk, 1900: uk, 1914: uk, 1960: 'Jamaica' }],
    ['Puerto Rico', [-66.4, 18.2], { 1715: 'Puerto Rico (Spain), under Spain', 1783: 'Spain', 1871: 'Spain', 1880: 'Spain', 1900: 'Spain', 2012: 'Puerto Rico' }],
    ['Lesbos', [26.3, 39.2], { 1700: 'Ottoman Empire', 1900: 'Ottoman Empire', 1914: 'Greece', 1920: 'Greece', 1930: 'Greece', 1938: 'Greece', 1945: 'Greece', 1960: 'Greece', 1994: 'Greece', 2012: 'Greece' }],
    ['Rhodes', [27.95, 36.2], { 1500: undefined, 1530: 'Ottoman Empire', 1960: 'Greece', 1994: 'Greece', 2012: 'Greece' }],
    ['Crete', [24.9, 35.2], { 1530: 'Venice', 1600: 'Venice', 1700: 'Ottoman Empire', 1880: 'Ottoman Empire', 1914: 'Greece', 1945: 'Greece', 2012: 'Greece' }],
    ['Mallorca', [3, 39.6], { 1783: 'Spain', 1900: 'Spain', 1945: 'Spain', 2012: 'Spain' }],
    ['Sardinia', [9.1, 40.1], { 1783: 'Kingdom of Sardinia', 1871: 'Italy', 1994: 'Italy' }],
    ['Sicily', [14.2, 37.5], { 1800: 'Kingdom of the Two Sicilies', 1945: 'Italy' }],
    ['Saaremaa', [22.5, 58.4], { 1900: 'Russian Empire', 1930: 'Estonia', 1945: 'USSR', 1960: 'USSR', 2012: 'Estonia' }],
    ['Gotland', [18.5, 57.5], { 1815: 'Sweden–Norway', 1930: 'Sweden', 1945: 'Sweden', 2012: 'Sweden' }],
    ['Trinidad', [-61.3, 10.4], { 1871: uk, 1914: uk }],
    ['Prince Edward Island', [-63, 46.3], { 1900: 'Canada', 2012: 'Canada' }],
  ]
  for (const [place, point, owners] of right)
    for (const [year, realm] of Object.entries(owners)) assert.deepEqual(at(year, point), realm ? [realm] : [], `${place} in ${year}`)
})

test('no two realms cover the same ground from 1938 on', () => {
  for (const year of [1938, 1945, 1960, 1994, 2012]) {
    const doubled = new Set()
    for (let y = -55; y < 80; y += 2) for (let x = -179; x < 180; x += 2) {
      const here = at(year, [x, y])
      // Ecuador and Peru both claimed this land until 1942, and the source draws both.
      if (here.length > 1 && here.join() !== 'Peru,Ecuador') doubled.add(here.join(' / '))
    }
    assert.deepEqual([...doubled], [], `${year}`)
  }
})

test("better-drawn borders in 1994 don't glow as land won", () => {
  const { objects } = JSON.parse(readFileSync(new URL('../public/borders/gains/1994.json', import.meta.url), 'utf8'))
  const won = Object.values(objects)[0].geometries.map((g) => g.properties.NAME)
  for (const name of ['China', 'Mexico', 'Tanzania', 'Malawi', 'Mali', 'Oman', 'India', 'Yemen']) assert.ok(!won.includes(name), name)
  for (const name of ['Slovenia', 'Ukraine', 'Germany', 'Bangladesh', 'Armenia', 'Macedonia']) assert.ok(won.includes(name), name)
})
