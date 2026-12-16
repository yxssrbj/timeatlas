import { useEffect, useRef, useState } from 'react'
import type { RealmName } from './borders'
import { matchRealms, searchEntities, yearSuggestion, type Suggestion } from './search'

type Props = {
  index: RealmName[]
  year: number
  lastYear: number
  busy: boolean
  missed: string | null
  onPick: (hit: Suggestion) => void
}

export default function SearchBar({ index, year, lastYear, busy, missed, onPick }: Props) {
  const [query, setQuery] = useState('')
  const [hits, setHits] = useState<Suggestion[]>([])
  const [active, setActive] = useState(0)
  const [open, setOpen] = useState(false)
  const boxRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const q = query.trim()
    setActive(0)
    if (!q) {
      setHits([])
      return
    }
    const year_hit = yearSuggestion(q, lastYear)
    const local: Suggestion[] = [...(year_hit ? [year_hit] : []), ...matchRealms(index, q, year)]
    setHits(local)
    if (q.length < 3) return
    // People and anything else live on Wikidata, so that lookup waits for a pause in typing.
    const timer = setTimeout(() => {
      searchEntities(q)
        .then((people) =>
          setHits([...local, ...people.filter((p) => !local.some((l) => l.label === p.label))]),
        )
        .catch(() => {})
    }, 220)
    return () => clearTimeout(timer)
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
        placeholder="A place, a person, a year…"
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
      {missed && !busy && <p className="miss">{missed}</p>}
      {open && hits.length > 0 && (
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
        </ul>
      )}
    </div>
  )
}
