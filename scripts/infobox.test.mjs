import { test } from 'node:test'
import assert from 'node:assert/strict'
import { battleFacts, lines, boxDays } from './infobox.mjs'

const box = (fields) =>
  `{{Short description|x}}\n{{Infobox military conflict\n${Object.entries(fields).map(([k, v]) => `| ${k} = ${v}`).join('\n')}\n}}\nThe battle was...`

test('sides, result, commanders and losses come out as plain text', () => {
  assert.deepEqual(
    battleFacts(
      box({
        result: "[[Soviet Union|Soviet]] victory<ref>{{cite book|title=X}}</ref><br>German 6th Army destroyed",
        combatant1: '{{unbulleted list|{{flag|Nazi Germany}}|{{flag|Kingdom of Romania|name=Romania}}}}',
        combatant2: "'''{{flag|Soviet Union|1936}}'''",
        commander1: '{{flagicon|Nazi Germany}} [[Friedrich Paulus]]{{surrendered}}',
        commander2: '{{plainlist|\n* {{flagicon|USSR}} [[Georgy Zhukov]]\n* [[Vasily Chuikov]]\n}}',
        casualties1: '747,300',
        casualties2: '{{nowrap|1,129,619 total}}<br>478,741 killed or missing<br>650,878 wounded<br>2,769 aircraft',
      }),
    ),
    {
      sides: [['Nazi Germany', 'Kingdom of Romania'], ['Soviet Union']],
      result: 'Soviet victory',
      led: [['Friedrich Paulus'], ['Georgy Zhukov', 'Vasily Chuikov']],
      lost: ['747,300', '1,129,619 total'],
    },
  )
})

test('part of the losses is never passed off as all of them', () => {
  const facts = battleFacts(box({ combatant1: 'A', combatant2: 'B', casualties1: 'France:<br>1,000<br>Spain:<br>2,000<br>Italy:', casualties2: '300 killed' }))
  assert.deepEqual(facts.lost, ['', '300 killed'])
})

test('what cannot be read is left out, not shown as markup', () => {
  const read = lines('{{mystery|12}} dead<br>40 wounded')
  assert.deepEqual([...read], ['40 wounded'])
  assert.equal(read.gaps, true)
  const facts = battleFacts(box({ combatant1: 'A<br>{{mystery|B}}', combatant2: 'C', casualties1: '{{mystery|12}} dead<br>40 wounded', casualties2: '9' }))
  assert.deepEqual(facts.sides[0], ['A', 'others'], 'a missing name is owned up to')
  assert.deepEqual(facts.lost, ['', '9'], 'the wounded alone are not the losses')
  assert.equal(battleFacts(box({ combatant1: 'A', combatant2: 'B', result: 'See [[#Aftermath|Aftermath]]' })).result, undefined)
})

test('backers are not belligerents', () => {
  assert.deepEqual(battleFacts(box({ combatant1: "France<br>'''Supported by:'''<br>Britain", combatant2: 'Prussia' })).sides[0], ['France'])
})

test('an article with no battle box, or no second side, has no facts', () => {
  assert.equal(battleFacts('Just prose.'), undefined)
  assert.equal(battleFacts(box({ combatant1: 'A' })), undefined)
})

test('a long side says it was cut, and a split verdict keeps both halves', () => {
  const facts = battleFacts(box({ combatant1: 'A<br>B<br>C<br>D<br>E', combatant2: 'F', result: 'Inconclusive<br>German tactical victory<br>Fleet stays in port' }))
  assert.deepEqual(facts.sides[0], ['A', 'B', 'C', 'D', 'others'])
  assert.equal(facts.result, 'Inconclusive; German tactical victory')
})

test('a box date is read only when it gives plain days', () => {
  assert.deepEqual(boxDays('19 February – 26 March 1945<br>(1 month and 7 days)'), ['1945-02-19', '1945-03-26'])
  assert.deepEqual(boxDays('July 1–3, 1863'), ['1863-07-01', '1863-07-03'])
  assert.deepEqual(boxDays('1–3 July 1863'), ['1863-07-01', '1863-07-03'])
  assert.deepEqual(boxDays('December 26, 1862 &ndash; January 2, 1863'), ['1862-12-26', '1863-01-02'])
  assert.deepEqual(boxDays('{{start date|1812|9|7|df=y}}'), ['1812-09-07'])
  assert.deepEqual(boxDays('30 September 1941 – 20 April 1942'), ['1941-09-30', '1942-04-20'])
  assert.deepEqual(boxDays('{{start and end dates|1667|6|19|1667|6|24|df=y}}'), ['1667-06-19', '1667-06-24'])
  assert.deepEqual(boxDays('19 February – 26 March 1945<br />({{Age in weeks and days|month1=02|day1=19|year1=1945|month2=03|day2=26|year2=1945}})'), ['1945-02-19', '1945-03-26'])
  assert.deepEqual(boxDays('{{Date and age|6 June 1944}}'), ['1944-06-06'])
  assert.deepEqual(boxDays('{{start-date|October 13, 1863|October 13, 1863}}'), ['1863-10-13'])
  assert.equal(boxDays('18 or 19 February 1656'), undefined)
  assert.equal(boxDays('Spring 1410'), undefined)
  assert.equal(boxDays('c. 5 May 1410'), undefined)
  assert.equal(boxDays('28 June 1709 [[Old Style|O.S.]]'), undefined)
  assert.equal(boxDays('31 June 1410'), undefined)
})

test('a third side is shown, not dropped', () => {
  const facts = battleFacts(box({ combatant1: 'A', combatant2: 'B', combatant3: 'C', casualties3: '7 dead' }))
  assert.deepEqual(facts.sides, [['A'], ['B'], ['C']])
  assert.deepEqual(facts.lost, ['', '', '7 dead'])
})

test('half a bracket is half a fact, and a pointer to the article is no result', () => {
  const facts = battleFacts(box({ combatant1: 'A', combatant2: 'B', casualties1: '533 total (115 killed,', casualties2: '{{*}} 7 dead {{*}} 9 hurt', result: 'Aftermath section' }))
  assert.deepEqual(facts.lost, ['', '7 dead; 9 hurt'])
  assert.equal(facts.result, undefined)
})
