import { useEffect, useState } from 'react'
import WorldMap, { type RealmFeature } from './WorldMap'
import { loadSnapshot, nearestSnapshot, snapshotYears, type RealmFeatures } from './borders'

const FIRST = 1500
const LAST = new Date().getFullYear()

export default function App() {
  const [year, setYear] = useState(1700)
  const [snapshots, setSnapshots] = useState<number[]>([])
  const [features, setFeatures] = useState<RealmFeatures>()
  const [hover, setHover] = useState<{ realm: RealmFeature; x: number; y: number } | null>(null)
  const [selected, setSelected] = useState<RealmFeature | null>(null)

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
          <dl>
            <dt>Answered to</dt>
            <dd>{selected.properties.SUBJECTO || '—'}</dd>
            {selected.properties.wikipedia && (
              <>
                <dt>Read more</dt>
                <dd>
                  <a
                    href={`https://en.wikipedia.org/wiki/${encodeURIComponent(
                      selected.properties.wikipedia,
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {selected.properties.wikipedia.replace(/_/g, ' ')}
                  </a>
                </dd>
              </>
            )}
          </dl>
          <p className="todo">
            Events, rulers and portraits come next — they need Wikidata, which isn't wired up yet.
          </p>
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
