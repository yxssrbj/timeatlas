import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (file: string) => JSON.parse(readFileSync(new URL(`../public/${file}`, import.meta.url), 'utf8'))

test("Chronas' placeholder ruler XXX is stored as nobody, not as a ruler", () => {
  const { rulers }: { rulers: [string, string][] } = read('rulers.json')
  assert.deepEqual(rulers.filter(([name]) => name === 'XXX'), [])
})
