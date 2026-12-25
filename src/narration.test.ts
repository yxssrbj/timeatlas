import test from 'node:test'
import assert from 'node:assert/strict'
import { battleLine, breaths, opening, warLine } from './narration.ts'

test('the opening keeps the first sentences and drops what a voice would stumble on', () => {
  const text =
    'The Battle of Valutino (Russian: Валутино) took place on 19 August 1812 near Valutino[ru]. It was a rearguard action. More followed.'
  assert.equal(opening(text, 2), 'The Battle of Valutino took place on 19 August 1812 near Valutino. It was a rearguard action.')
})

test('a battle with only a label is named instead', () => {
  assert.equal(battleLine('Battles of Vilnius (1812)', '1812 series of battles'), 'Battles of Vilnius.')
  assert.equal(battleLine('Borodino', undefined), 'Borodino.')
})

test('brackets go even when nested, square, full-width or never closed', () => {
  assert.equal(opening('Wuhan (Chinese: 武漢; Japanese: 武漢作戦 (Bukan)), popularly known, fell.', 1), 'Wuhan, popularly known, fell.')
  assert.equal(opening('It was on 17 June [O.S. 27 June] 1675.', 1), 'It was on 17 June 1675.')
  assert.equal(opening('It was on 18 January（N.S.）1678.', 1), 'It was on 18 January 1678.')
  assert.equal(opening('The Alliance (Argentina, Brazil and (Uruguay) won.', 1), 'The Alliance won.')
  assert.equal(opening('Hodeidah, also Hudaydah (Arabic: x), , fell.', 1), 'Hodeidah, also Hudaydah, fell.')
})

test('an abbreviation does not end a sentence, and ranks and saints are said in full', () => {
  assert.equal(
    opening('It was led by U.S. Marines near Fort C. F. Smith. More followed.', 1),
    'It was led by U.S. Marines near Fort C. F. Smith.',
  )
  assert.equal(opening('Brig. Gen. Sully fought off Cape St. Vincent. More.', 1), 'Brigadier General Sully fought off Cape Saint Vincent.')
  assert.equal(opening('It was part of World War I. More followed.', 1), 'It was part of World War I.')
})

test('a range of years or days is read as one', () => {
  assert.equal(opening('The war of 1656–1658 and 1719-20.', 1), 'The war of 1656 to 1658 and 1719 to 20.')
})

test('a sentence Wikipedia cut short is left out', () => {
  assert.equal(opening('It began in 1863. It ended near Fort C.', 2), 'It began in 1863.')
  assert.equal(battleLine('Siege of Derna', 'The siege was led by the Marines and the U.S.'), 'Siege of Derna.')
  assert.equal(warLine('Swedish War', 'The war can be divided into:'), 'Swedish War.')
})

test('a bare label is introduced by its name', () => {
  assert.equal(warLine('Naval War', '1680–1681 naval war'), 'Naval War: 1680 to 1681 naval war.')
  assert.equal(warLine('Naval War', undefined), 'Naval War.')
  assert.equal(battleLine('Coastal Defense', 'Clashes in the coastal region in 1821'), 'Coastal Defense: Clashes in the coastal region in 1821.')
})

test('a long line is spoken in breaths the voice can hold, losing no words', () => {
  const long = `${'The army marched on, '.repeat(30)}and stopped. Then it rested.`
  const parts = breaths(long)
  assert.ok(parts.every((p) => p.length <= 300))
  assert.equal(parts.join(' '), long)
  assert.deepEqual(breaths('It began. It ended.'), ['It began. It ended.'])
})
