// Reads who fought, who won and what it cost out of a Wikipedia battle article's fact box.
// Written by hand by thousands of people, so the rule is: what can't be read plainly is
// left out, never guessed at.

/** `{{flagcountry|X}}` and its many cousins, which all put the name first. */
const NAMES = /^(flag|flagcountry|flagu|flagged|flaglink|army|navy|air force|nowrap|nobold|small|smaller|big|nobr|center|noitalic|longitem|flag\+link|flagd|flag country|slink|section link|illm|naval|abbr|allow wrap|resize|ill|interlanguage link|circa|c\.|ca\.|formatnum:.*|font color)$/
const LISTS = /^(plainlist|plain list|indented plainlist|unbulleted list|unbulletedlist|ubl|ubli|ublist|blist|bulletedlist|flatlist|hlist|tree list|bulleted list|collapsible list|clist|multiple image|br separated entries)$/
/** Marks after a commander's name or a figure: how they ended, not who they were. */
const SILENT = /^(flagicon|flagdeco|flag icon|flagicon image|flag decoration|noflag|surrender|suicide|sfnm|ref label|notetag|#tag:ref|tree list end|efn|efn-ua|efn-la|sfn|sfnp|refn|r|rp|ref|cn|fact|kia|wia|pow|executed|surrendered|dow|mia|skull and crossbones|dagger|double-dagger|citation needed.*|cite .*|harvnb|clarify.*|tree list\/end|endplainlist|end ?plainlist|flagathlete)$/
const CODES = { UK: 'United Kingdom', GBR: 'United Kingdom', USA: 'United States', US: 'United States', USSR: 'Soviet Union', FRA: 'France', GER: 'Germany', ITA: 'Italy', JPN: 'Japan', POL: 'Poland', CAN: 'Canada', AUS: 'Australia', IND: 'India', CHN: 'China' }

/** Splits on `|` where it isn't inside a link or a template. */
function pieces(text) {
  const out = ['']
  let depth = 0
  for (let i = 0; i < text.length; i++) {
    const two = text.slice(i, i + 2)
    if (two === '{{' || two === '[[') depth++
    if (two === '}}' || two === ']]') depth--
    if (two === '{{' || two === '[[' || two === '}}' || two === ']]') {
      out[out.length - 1] += two
      i++
    } else if (text[i] === '|' && depth === 0) out.push('')
    else out[out.length - 1] += text[i]
  }
  return out
}

function template(inside, unknown) {
  const [head, ...rest] = pieces(inside)
  const name = head.trim().toLowerCase().replace(/_/g, ' ')
  const plain = rest.filter((r) => !/^\s*[\w -]+\s*=/.test(r))
  if (CODES[head.trim()]) return CODES[head.trim()]
  if (SILENT.test(name)) return ''
  if (name === '*') return '\n'
  if (name === 'ndash' || name === 'endash' || name === 'snd') return ' – '
  if (name === 'lang' || name === 'langx') return plain[1] ?? ''
  if (name.startsWith('formatnum:')) return name.slice(10)
  if (NAMES.test(name)) return plain[0] ?? ''
  if (LISTS.test(name)) return '\n' + plain.join('\n') + '\n'
  unknown?.set(name, (unknown.get(name) ?? 0) + 1)
  return '\u0000' // Something was here that we can't read.
}

/** Wiki markup to plain lines. A line holding something unreadable is dropped whole, and
 *  `gaps` says that happened, since what is left may no longer be the full story. */
export function lines(markup, unknown) {
  let text = markup
  // Innermost first, so a flag inside a list inside a note comes out right.
  for (let i = 0; i < 12 && text.includes('{{'); i++)
    text = text.replace(/\{\{((?:(?!\{\{|\}\})[\s\S])*)\}\}/g, (_, inside) => template(inside, unknown))
  const all = text
    .replace(/\[\[(?:File|Image):(?:[^[\]]|\[\[[^\]]*\]\])*\]\]/gi, '')
    .replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, '$1')
    .replace(/\[https?:\S+\s*([^\]]*)\]/g, '$1')
    .replace(/<br\s*\/?>|<\/?(?:li|ul|p|div)[^>]*>|<hr\s*\/?>|-{4,}/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/'{2,}/g, '')
    .replace(/&nbsp;|&#160;/g, ' ')
    .replace(/&ndash;/g, '–')
    .replace(/&amp;/g, '&')
    .split('\n')
    .map((l) => l.replace(/^[\s*:;#•]+/, '').replace(/\(\s*\)/g, '').replace(/\s+/g, ' ').trim())
    .filter(Boolean)
  const whole = (l) => l.split('(').length === l.split(')').length
  const kept = all.filter((l) => whole(l) && !/[\u0000{}|[\]]/.test(l))
  return Object.assign(kept, { gaps: kept.length < all.length })
}

/** The article's battle box as its named fields, or undefined when it has none. */
export function battleBox(article) {
  const text = article.replace(/<!--[\s\S]*?-->/g, '').replace(/<ref[^>]*\/>|<ref[\s\S]*?<\/ref>/gi, '')
  const start = text.search(/\{\{\s*infobox[ _](military conflict|military operation|civilian attack|battle)/i)
  if (start < 0) return undefined
  let depth = 0
  let end = start
  for (; end < text.length; end++) {
    const two = text.slice(end, end + 2)
    if (two === '{{') depth++, end++
    else if (two === '}}' && (end++, --depth === 0)) break
  }
  const box = {}
  for (const piece of pieces(text.slice(start + 2, end - 1)).slice(1)) {
    const at = piece.indexOf('=')
    if (at > 0) box[piece.slice(0, at).trim().toLowerCase()] = piece.slice(at + 1).trim()
  }
  return box
}

const heading = (l) => /:$/.test(l)
const MOST = 4

/** A side's names, stopping at "Supported by:" and the like, which are not the side itself.
 *  A list that had to be cut, or had a name we couldn't read, says so. */
function names(markup, unknown) {
  const all = lines(markup ?? '', unknown)
  const stop = all.findIndex((l) => /support/i.test(l))
  const listed = [...new Set((stop < 0 ? all : all.slice(0, stop)).filter((l) => !heading(l) && !/^\d/.test(l)))]
  const some = listed.filter((l) => l.length < 60).slice(0, MOST)
  return some.length && (all.gaps || some.length < listed.length) ? [...some, 'others'] : some
}

/** Losses are a total, a short list, or a page of footnotes. Only the first two are shown:
 *  the opening lines of a long one would pass off part of the dead as all of them. */
function losses(markup, unknown) {
  const all = lines(markup ?? '', unknown)
  const total = all.find((l) => /\btotal\b/i.test(l) && /\d/.test(l))
  const said = total ? [total] : all
  if (!said.some((l) => /\d|unknown|heavy|light|none|minimal/i.test(l)) || said.length > 3 || (all.gaps && !total)) return undefined
  const text = said.join('; ')
  return text.length < 160 ? text : undefined
}

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']

/** The day a box says it began, and the day it ended if that was another. Only plain days
 *  are read: "spring 1410", "c. 5 May" or a date in two calendars gives nothing. */
export function boxDays(markup) {
  const spelt = (y, m, d) => `${+d} ${MONTHS[m - 1]} ${y}`
  const read = lines(
    (markup ?? '')
      // How long it lasted, which is worked out from the dates and is not one itself.
      .replace(/\{\{\s*(?:age in|date range and age in)[^{}]*\}\}/gi, '')
      .replace(/\{\{\s*(?:start-date|date and age|start date and age)\s*\|([^|{}]*[a-z][^|{}]*)[^{}]*\}\}/gi, '$1')
      .replace(/\{\{\s*nbsp\s*\}\}/gi, ' ')
      .replace(/\{\{\s*start and end dates\|(\d+)\|(\d+)\|(\d+)\|(\d+)\|(\d+)\|(\d+)[^}]*\}\}/gi, (_, y, m, d, y2, m2, d2) => `${spelt(y, m, d)} – ${spelt(y2, m2, d2)}`)
      .replace(/\{\{\s*(?:start|end)[ -]date[^|}]*\|(\d+)\|(\d+)\|(\d+)[^}]*\}\}/gi, (_, y, m, d) => spelt(y, m, d)),
    new Map(),
  )
  if (read.gaps || !read.length) return undefined
  const text = read[0].replace(/\([^)]*\)/g, '').replace(/\s*(?:–|—|-|\bto\b)\s*/g, '–').replace(/,/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase()
  const m = `(${MONTHS.join('|')})`
  const dmy = text.match(new RegExp(`^(\\d{1,2})(?: ${m})?(?: (\\d{3,4}))?(?:–(\\d{1,2}) ${m} (\\d{3,4}))?$`))
  const mdy = text.match(new RegExp(`^${m} (\\d{1,2})(?: (\\d{3,4}))?(?:–(?:${m} )?(\\d{1,2}) (\\d{3,4}))?$`))
  let from, to
  if (dmy) {
    const [, d, mon, y, d2, mon2, y2] = dmy
    from = [y ?? y2, mon ?? mon2, d]
    to = d2 && [y2, mon2, d2]
  } else if (mdy) {
    const [, mon, d, y, mon2, d2, y2] = mdy
    from = [y ?? y2, mon, d]
    to = d2 && [y2, mon2 ?? mon, d2]
  } else return undefined
  const days = [from, to].filter(Boolean).map(([y, mon, d]) => {
    const iso = `${String(y).padStart(4, '0')}-${String(MONTHS.indexOf(mon) + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
    const real = new Date(`${iso}T00:00:00Z`)
    return !Number.isNaN(+real) && real.toISOString().startsWith(iso) ? iso : undefined
  })
  return days.includes(undefined) || days[1] < days[0] ? undefined : days
}

/** What the card shows, or undefined when the box doesn't say who fought. */
export function battleFacts(article, unknown) {
  const box = battleBox(article)
  if (!box) return undefined
  const third = names(box.combatant3, unknown)
  const each = third.length ? [1, 2, 3] : [1, 2]
  const sides = each.map((n) => names(box[`combatant${n}`], unknown))
  if (sides.some((side) => !side.length)) return undefined
  // The verdict, plus a second one where historians or the box itself disagree.
  const [first, second] = lines(box.result ?? '', unknown)
  const result = /victory|inconclusive|disputed|draw|claim/i.test(second ?? '') ? `${first}; ${second}` : first
  const led = each.map((n) => names(box[`commander${n}`], unknown))
  const lost = each.map((n) => losses(box[`casualties${n}`], unknown))
  return {
    sides,
    ...(result && result.length < 120 && !/^(see|aftermath|none)\b/i.test(result) ? { result } : {}),
    ...(led.some((l) => l.length) ? { led } : {}),
    ...(lost.some(Boolean) ? { lost: lost.map((l) => l ?? '') } : {}),
  }
}
