import { useEffect, useState } from 'react'
import WorldMap, { type RealmFeature } from './WorldMap'
import { loadSnapshot, nearestSnapshot, snapshotYears, type RealmFeatures } from './borders'
import { loadEvents, loadPage, loadRulers, type HistEvent, type Page, type Ruler } from './wikidata'

const FIRST = 1500
const LAST = new Date().getFullYear()

export default function App() {
  const [year, setYear] = useState(1700)
  const [snapshots, setSnapshots] = useState<number[]>([])
  const [features, setFeatures] = useState<RealmFeatures>()
  const [hover, setHover] = useState<{ realm: RealmFeature; x: number; y: number } | null>(null)
  const [selected, setSelected] = useState<RealmFeature | null>(null)
  const [page, setPage] = useState<Page | null>(null)
  const [rulers, setRulers] = useState<Ruler[] | null>(null)
  const [events, setEvents] = useState<HistEvent[] | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    snapshotYears().then(setSnapshots)
  }, [])

  const shown = snapshots.length ? nearestSnapshot(year, snapshots) : null

  useEffect(() => {
    if (shown === null) return
    let current = true
    // The old selection belongs to the old snapshot's geometry, so drop it.
    setSelected(null)
    loadSnapshot(shown).then((f) => {
      if (current) setFeatures(f)
    })
    return () => {
      current = false
    }
  }, [shown])

  useEffect(() => {
    setPage(null)
    setRulers(null)
    setEvents(null)
    setFailed(false)
    if (!selected) return
    let current = true
    loadPage(selected.properties)
      .then((p) => current && setPage(p))
      .catch(() => current && setFailed(true))
    return () => {
      current = false
    }
  }, [selected])

  // Rulers and events are keyed on the snapshot year, not the slider, so dragging
  // doesn't fire a query a tick. These queries are slow, so they fill in behind the page.
  useEffect(() => {
    setRulers(null)
    setEvents(null)
    if (!page?.qid || shown === null) return
    let current = true
    const qid = page.qid
    // Wikidata queues queries from one client, so asking for everything at once makes
    // the reader wait for the slowest. Events are the point of the panel, so they go first.
    loadEvents(qid, shown)
      .then((e) => current && setEvents(e))
      .catch(() => current && setEvents([]))
      .finally(() => {
        if (!current) return
        loadRulers(qid, shown)
          .then((r) => current && setRulers(r))
          .catch(() => current && setRulers([]))
      })
    return () => {
      current = false
    }
  }, [page, shown])

  return (
    <div className="app">
      <WorldMap
        features={features}
        selected={selected}
        onHover={(realm, at) => setHover(realm ? { realm, ...at } : null)}
        onSelect={setSelected}
      />

      {hover && (
        <div className="peek" style={{ left: hover.x + 14, top: hover.y + 14 }}>
          <h2>{hover.realm.properties.NAME}</h2>
          {hover.realm.properties.SUBJECTO !== hover.realm.properties.NAME && (
            <p>under {hover.realm.properties.SUBJECTO}</p>
          )}
        </div>
      )}

      {selected && (
        <aside className="panel">
          <button className="close" onClick={() => setSelected(null)} aria-label="Close">
            ×
          </button>
          <h1>{selected.properties.NAME}</h1>
          <p className="sub">as it stood in {shown}</p>

          {selected.properties.SUBJECTO !== selected.properties.NAME && (
            <dl>
              <dt>Answered to</dt>
              <dd>{selected.properties.SUBJECTO}</dd>
            </dl>
          )}

          {failed && <p className="note">Couldn't reach Wikipedia just now.</p>}
          {!failed && !page && <p className="note">Reading Wikipedia…</p>}

          {page && (
            <div className="story">
              {page.thumbnail && <img className="plate" src={page.thumbnail} alt="" />}
              {page.extract && <p>{page.extract}</p>}
              {!page.qid && <p className="note">No Wikipedia match for this name.</p>}

              {page.qid && !events && <p className="note">Reading Wikidata…</p>}

              {rulers && rulers.length > 0 && (
                <>
                  <h2>Who ruled</h2>
                  <ul className="figures">
                    {rulers.map((ruler) => (
                      <li key={ruler.name}>
                        {ruler.image ? (
                          <img src={`${ruler.image}?width=140`} alt="" />
                        ) : (
                          <span className="no-likeness">no likeness</span>
                        )}
                        <strong>{ruler.name}</strong>
                        {(ruler.from || ruler.to) && (
                          <span className="reign">
                            {ruler.from ?? '?'}–{ruler.to ?? ''}
                          </span>
                        )}
                        {ruler.title && <span className="office">{ruler.title}</span>}
                      </li>
                    ))}
                  </ul>
                  <p className="caveat">
                    Portraits are often an artist's impression rather than a true likeness.
                  </p>
                </>
              )}

              {events && events.length > 0 && (
                <>
                  <h2>Around then</h2>
                  <ul className="events">
                    {events.map((event) => (
                      <li key={event.source}>
                        <p className="headline">
                          <span className="when">{event.year}</span>
                          <a href={event.source} target="_blank" rel="noreferrer">
                            {event.label}
                          </a>
                        </p>
                        {event.summary && <p className="gist">{event.summary}</p>}
                      </li>
                    ))}
                  </ul>
                </>
              )}

              {rulers && events && !rulers.length && !events.length && (
                <p className="note">Wikidata has no rulers or events recorded for this year.</p>
              )}

              {page.qid && (
                <p className="caveat">
                  From{' '}
                  <a
                    href={`https://www.wikidata.org/wiki/${page.qid}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Wikidata
                  </a>{' '}
                  and{' '}
                  <a
                    href={`https://en.wikipedia.org/wiki/${encodeURIComponent(page.title)}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Wikipedia
                  </a>
                  . Verified sources.
                </p>
              )}
            </div>
          )}
        </aside>
      )}

      <div className="years">
        <div className="read">
          <span className="year">{year}</span>
          <span className="note">
            {shown === null
              ? 'loading…'
              : shown === year
                ? 'borders surveyed this year'
                : `nearest survey: ${shown}`}
          </span>
        </div>
        <input
          type="range"
          min={FIRST}
          max={LAST}
          step={1}
          value={year}
          onChange={(e) => setYear(Number(e.target.value))}
          aria-label="Year"
        />
      </div>
    </div>
  )
}
