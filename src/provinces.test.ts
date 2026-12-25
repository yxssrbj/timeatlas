import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { toneAcross } from './provinces.ts'

const toneOn = (colour?: string, ground?: number[], shade?: number) => toneAcross([{ colour, ground, shade }])

const read = (file: string) => JSON.parse(readFileSync(new URL(`../public/${file}`, import.meta.url), 'utf8'))

test("Chronas' placeholder ruler XXX is stored as nobody, not as a ruler", () => {
  const { rulers }: { rulers: [string, string][] } = read('rulers.json')
  assert.deepEqual(rulers.filter(([name]) => name === 'XXX'), [])
})

test('province names go dark on light provinces and light on dark ones', async () => {
  assert.equal(toneOn('rgb(255,214,0)'), 'on-light') // Mamluk yellow
  assert.equal(toneOn('rgb(233,155,81)'), 'on-light') // Yemen orange
  assert.equal(toneOn('rgb(60,40,150)'), 'on-dark') // deep purple
  assert.equal(toneOn('rgb(104,30,20)'), 'on-dark') // dark red
  assert.equal(toneOn(undefined), 'on-dark') // nobody held it: dark unclaimed land
})

test('an empty province takes its tone from the country colour underneath', async () => {
  assert.equal(toneOn(undefined, [174, 152, 104]), 'on-light') // Tindouf on Morocco's tan
  assert.equal(toneOn(undefined, [60, 60, 55]), 'on-dark')
  assert.equal(toneOn('rgb(255,214,0)', [40, 40, 40]), 'on-light') // yellow stays light over dark land
})

test("near the screen's edge, the paper's dark rim counts toward the ground", async () => {
  const tan = 'rgb(230,231,62)'
  assert.equal(toneOn(tan, [150, 140, 120]), 'on-light')
  assert.equal(toneOn(tan, [150, 140, 120], 0.5), 'on-dark') // half-darkened by the rim
})

test('a long name takes its tone from all the ground it crosses', async () => {
  const yellow = { colour: 'rgb(255,214,0)' }
  const purple = { colour: 'rgb(60,40,150)' }
  assert.equal(toneAcross([yellow, purple, purple, purple]), 'on-dark')
  assert.equal(toneAcross([yellow, yellow, yellow, purple]), 'on-light')
})

test('shapes that share a name share its owner, in every year', () => {
  const topo = read('provinces.json')
  const names: string[] = topo.objects.provinces.geometries.map((g: { properties: { name: string } }) => g.properties.name)
  const { held }: { held: Record<string, number[]> } = read('rulers.json')
  const split = new Set<string>()
  for (const row of Object.values(held)) {
    const owner = new Map<string, number>()
    names.forEach((name, i) => {
      if (owner.has(name) && owner.get(name) !== row[i]) split.add(name)
      owner.set(name, row[i])
    })
  }
  assert.deepEqual([...split], [])
})
