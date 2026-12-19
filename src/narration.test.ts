import test from 'node:test'
import assert from 'node:assert/strict'
import { battleLine, opening } from './narration.ts'

test('the opening keeps the first sentences and drops what a voice would stumble on', () => {
  const text =
    'The Battle of Valutino (Russian: Валутино) took place on 19 August 1812 near Valutino[ru]. It was a rearguard action. More followed.'
  assert.equal(opening(text, 2), 'The Battle of Valutino took place on 19 August 1812 near Valutino. It was a rearguard action.')
})

test('a battle with only a label is named instead', () => {
  assert.equal(battleLine('Battles of Vilnius (1812)', '1812 series of battles'), 'Battles of Vilnius.')
  assert.equal(battleLine('Borodino', undefined), 'Borodino.')
})
