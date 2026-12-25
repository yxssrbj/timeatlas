import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import type { Conflicts } from './conflicts.ts'
import { mainWar, pulseOf } from './timeline.ts'

const real: Conflicts = JSON.parse(readFileSync(new URL('../public/conflicts.json', import.meta.url), 'utf8'))

test('the pulse counts each year’s battles and the wars underway in it', () => {
  const battle = (year: number) => ({ id: String(year), name: '', year, day: '', of: [], lon: 0, lat: 0 })
  const war = (from: number, to?: number) => ({ id: String(from), name: '', from, to, sides: [], source: 'wikidata' as const })
  const { battles, wars } = pulseOf({ battles: [battle(1500), battle(1502), battle(1502), battle(1490)], wars: [war(1490, 1501), war(1502)] }, 1500, 1503)
  assert.deepEqual(battles, [1, 0, 2, 0])
  assert.deepEqual(wars, [1, 1, 1, 0])
})

test('a year is named by the war most of its battles belong to', () => {
  assert.equal(mainWar(real, 1863), 'American Civil War')
  assert.equal(mainWar(real, 1916), 'World War I')
  assert.equal(mainWar(real, 1943), 'World War II')
  assert.equal(mainWar({ battles: [], wars: [] }, 1863), undefined)
})
