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
