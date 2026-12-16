import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bestRealmFor, matchRealms, nearestYear, yearSuggestion } from './search.ts'

const index = [
  { name: 'France', years: [1900, 1914, 1945] },
  { name: 'Kingdom of France', years: [1500, 1600, 1700] },
  { name: 'French West Africa', years: [1914, 1945] },
  { name: 'Ottoman Empire', years: [1500, 1700, 1914] },
]

test('a bare year in range becomes a jump', () => {
  assert.equal(yearSuggestion('1683', 2026)?.year, 1683)
  assert.equal(yearSuggestion(' 1683 ', 2026)?.year, 1683)
})

test('years outside the map are not offered', () => {
  assert.equal(yearSuggestion('1200', 2026), undefined)
  assert.equal(yearSuggestion('3000', 2026), undefined)
  assert.equal(yearSuggestion('16833', 2026), undefined)
})

test('exact name beats prefix beats contains', () => {
  assert.deepEqual(
    matchRealms(index, 'france', 1700).map((s) => s.label),
    ['France', 'Kingdom of France'],
  )
})

test('a partial name still finds it', () => {
  assert.deepEqual(
    matchRealms(index, 'ottom', 1700).map((s) => s.label),
    ['Ottoman Empire'],
  )
})

test('a match lands on the snapshot nearest where you already are', () => {
  assert.equal(matchRealms(index, 'ottoman', 1890)[0].year, 1914)
  assert.equal(matchRealms(index, 'ottoman', 1600)[0].year, 1500)
})

test('one letter is not a search', () => {
  assert.deepEqual(matchRealms(index, 'f', 1700), [])
})

test('nearestYear picks the closest snapshot', () => {
  assert.equal(nearestYear([1500, 1700, 1914], 1690), 1700)
})

test('a jurisdiction resolves to a realm the map draws', () => {
  assert.equal(bestRealmFor('Kingdom of France', index)?.name, 'Kingdom of France')
  assert.equal(bestRealmFor('France', index)?.name, 'France')
})

test('a realm named inside a longer label is found', () => {
  assert.equal(bestRealmFor('Republic of France', index)?.name, 'France')
})

test('a name buried inside another word is not a match', () => {
  // "Ottoman Turkish" holds the letters of "Oman", which used to send the map to the Gulf.
  // Nothing here is the right answer, so nothing is the right result.
  const withOman = [...index, { name: 'Oman', years: [1700] }]
  assert.equal(bestRealmFor('Ottoman Turkish', withOman), undefined)
  assert.equal(bestRealmFor('Ottoman cuisine', [{ name: 'Oman', years: [1700] }]), undefined)
})
