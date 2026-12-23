import { useEffect, useRef, useState } from 'react'
import { match, searchPeople, yearSuggestion, type Entry, type Suggestion } from './search'

type Props = {
  index: Entry[]
  year: number
  lastYear: number
  busy: boolean
  missed: string | null
  /** Why the map is where it is, when that takes saying. */
  note: string | undefined
  onPick: (hit: Suggestion) => void
}

export default function SearchBar({ index, year, lastYear, busy, missed, note, onPick }: Props) {
  const [query, setQuery] = useState('')
  const [hits, setHits] = useState<Suggestion[]>([])
  const [active, setActive] = useState(0)
  const [open, setOpen] = useState(false)
  /** Where the search for people stands, so an empty list says why it is empty. */
  const [people, setPeople] = useState<'idle' | 'asking' | 'failed'>('idle')
  const boxRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const q = query.trim()
    setActive(0)
    setPeople('idle')
    if (!q) {
      setHits([])
      return
    }
    const year_hit = yearSuggestion(q, lastYear)
    const local: Suggestion[] = [...(year_hit ? [year_hit] : []), ...match(index, q, year)]
    setHits(local)
    // Nobody is called 1815, and Wikidata turns away those who ask too often.
    if (q.length < 3 || /^\d+$/.test(q)) return
    setPeople('asking')
    let current = true
    const timer = setTimeout(() => {
      searchPeople(q)
        .then((found) => {
          if (!current) return
          setHits([...local, ...found])
          setPeople('idle')
        })
        .catch((error) => {
          console.error('No people:', error)
          if (current) setPeople('failed')
        })
    }, 350)
    return () => {
      current = false
      clearTimeout(timer)
    }
  }, [query, index, year, lastYear])

  useEffect(() => {
    const away = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', away)
    return () => document.removeEventListener('mousedown', away)
  }, [])

  const pick = (hit: Suggestion) => {
    onPick(hit)
    setOpen(false)
    setQuery(hit.kind === 'year' ? hit.label : hit.label)
  }

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') return setOpen(false)
    if (!hits.length) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((i) => (i + 1) % hits.length)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => (i - 1 + hits.length) % hits.length)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      pick(hits[active])
    }
  }

  return (
    <div className="search" ref={boxRef}>
      <input
        value={query}
        placeholder="A place, battle, person or year…"
        aria-label="Search"
        onChange={(e) => {
          setQuery(e.target.value)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKey}
      />
      {busy && <span className="working">looking…</span>}
      {/* Outside the dropdown: a miss has to be readable after the list has closed. */}
      {(missed ?? note) && !busy && <p className="miss">{missed ?? note}</p>}
      {open && query.trim().length > 1 && (
        <ul className="hits">
          {hits.map((hit, i) => (
            <li
              key={`${hit.kind}-${hit.label}-${i}`}
              className={i === active ? 'on' : undefined}
              onMouseEnter={() => setActive(i)}
              onMouseDown={(e) => {
                e.preventDefault()
                pick(hit)
              }}
            >
              <span className="what">{hit.label}</span>
              <span className="why">{hit.note}</span>
            </li>
          ))}
          {people === 'asking' && <li className="aside">Looking for people…</li>}
          {people === 'failed' && <li className="aside">Couldn’t search for people just now.</li>}
          {people === 'idle' && !hits.length && <li className="aside">Nothing found by that name.</li>}
        </ul>
      )}
    </div>
  )
}
