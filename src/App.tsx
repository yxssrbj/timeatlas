import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import SearchBar from './SearchBar'
import WorldMap, { type RealmFeature } from './WorldMap'
import { loadAtlas, MODERN, type Atlas } from './provinces.ts'
import {
  biggestNamed,
  nearestSnapshot,
  realmAt,
  realmNames,
  snapshotYears,
  type RealmName,
  UNRECORDED,
} from './borders'
import {
  battlesIn,
  loadConflicts,
  loadFacts,
  matchSides,
  realmsAtWar,
  warsIn,
  calendarGap,
  dateText,
  whenFought,
  type Battle,
  type Conflicts,
  type Facts,
  type War,
} from './conflicts'
import { km2, reachOf } from './reach.ts'
import { landSince, loadTransfers, type Transfers } from './transfers.ts'
import { BREAKTHROUGHS, type Breakthrough } from './breakthroughs.ts'
import { eraOf, fillOf } from './look.ts'
import { mainWar } from './timeline.ts'
import { Timeline } from './Timeline.tsx'
import { loadSurvey, type Survey } from './survey.ts'
import { findable, lookup, placePerson, type Spot, type Suggestion } from './search'
import { statusOf, type Status } from './status.ts'
import { CREDITS } from './figures.ts'
import { loadCities, type City } from './cities.ts'
import { campaign } from './theatre.ts'
import {
  loadEvents,
  loadPage,
  loadRulers,
  loadSummary,
  rulersAt,
  type HistEvent,
  type Page,
  type Ruler,
} from './wikidata'

const FIRST = 1500
const LAST = new Date().getFullYear()

/** Gold for the ten largest (or the top third of a short list), so a great power stands out. */
const Rank = ({ place, of, among }: { place: number; of: number; among: string }) => (
  <span className={place <= Math.min(10, of / 3) ? 'rank top' : 'rank'}>
    no. {place} of {of} {among}
  </span>
)

const listed = (names: string[]) => new Intl.ListFormat('en').format(names)
const rulerLine = ({ under, how }: Status) => (under.length ? `${how} ${listed(under)}` : undefined)

/** Something for the map to zoom to: the area these places cover. */
const around = (places: { lon: number; lat: number }[]): RealmFeature => ({
  type: 'Feature',
  properties: { NAME: '', SUBJECTO: '', wikipedia: '' },
  geometry: { type: 'MultiPoint', coordinates: places.map((p) => [p.lon, p.lat]) },
})

/** The panel tells a realm's biggest transfers of land: Britain has 45 between two surveys. */
const MOST_TOLD = 6

/** Who fought, what came of it, who led and what it cost, side against side. */
const BattleFacts = ({ facts }: { facts: Facts }) => (
  <>
    {facts.result && (
      <p className="result">
        <span>Result</span>
        <strong>{facts.result}</strong>
      </p>
    )}
    <div className="versus">
      {facts.sides.map((side, i) => (
        <section key={i}>
          <h2>{side.join(', ')}</h2>
          {!!facts.led?.[i].length && (
            <p>
              <span>Led by</span>
              {facts.led[i].join(', ')}
            </p>
          )}
          {facts.lost?.[i] && (
            <p>
              <span>Losses</span>
              {facts.lost[i]}
            </p>
          )}
        </section>
      ))}
    </div>
  </>
)

export default function App() {
  const [year, setYear] = useState(1700)
  const [snapshots, setSnapshots] = useState<number[]>([])
  const [loaded, setLoaded] = useState<Survey>()
  const [hover, setHover] = useState<{ title: string; note?: string; x: number; y: number } | null>(
    null,
  )
  const [selected, setSelected] = useState<RealmFeature | null>(null)
  const [page, setPage] = useState<Page | null>(null)
  const [rulers, setRulers] = useState<Ruler[] | null>(null)
  const [events, setEvents] = useState<HistEvent[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [names, setNames] = useState<RealmName[]>([])
  const [transfers, setTransfers] = useState<Transfers>()
  /** What the search is waiting to select once its snapshot has loaded: a realm by name, or
   *  the one drawn at a spot. */
  const [wanted, setWanted] = useState<{ year: number; name: string } | Spot | null>(null)
  /** The city or birthplace searched for, pinned while the map is on that year. */
  const [spot, setSpot] = useState<Spot | null>(null)
  const [focus, setFocus] = useState<RealmFeature | null>(null)
  const [looking, setLooking] = useState(false)
  const [missed, setMissed] = useState<string | null>(null)
  const [conflicts, setConflicts] = useState<Conflicts>({ battles: [], wars: [] })
  const [battle, setBattle] = useState<Battle | null>(null)
  const [facts, setFacts] = useState<Record<string, Facts>>({})
  const [chosenWar, setChosenWar] = useState<War | null>(null)
  const [story, setStory] = useState<string | null | undefined>(undefined)
  const [found, setFound] = useState<Breakthrough | null>(null)
  const [findsOn, setFindsOn] = useState(true)
  const [warHover, setWarHover] = useState<War | null>(null)
  // On a phone the open list would cover a third of the map, so it starts folded.
  const [warsOpen, setWarsOpen] = useState(() => !matchMedia('(max-width: 40rem)').matches)
  // The chosen war being played aloud from its panel, and the line being read.
  const [narrating, setNarrating] = useState(false)
  const [caption, setCaption] = useState<string | null>(null)
  const [cities, setCities] = useState<City[]>([])

  useEffect(() => {
    snapshotYears().then(setSnapshots)
    realmNames().then(setNames).catch((error) => console.error('No realm names:', error))
    loadTransfers().then(setTransfers).catch((error) => console.error('No land transfers:', error))
    loadConflicts().then(setConflicts).catch((error) => console.error('No battles or wars:', error))
    loadCities().then(setCities).catch((error) => console.error('No cities:', error))
  }, [])

  const fought = useMemo(() => battlesIn(conflicts.battles, year), [conflicts, year])
  const fightingIn = useMemo(() => mainWar(conflicts, year), [conflicts, year])
  const warring = useMemo(() => warsIn(conflicts.wars, year), [conflicts, year])

  // Hovering a war previews who fought it; clicking one keeps that showing.
  const litWar = narrating ? chosenWar : (warHover ?? chosenWar)

  /** The battles on the chosen war's line, which its cards step through. */
  const stops = useMemo(
    () =>
      chosenWar
        ? campaign(conflicts.battles, chosenWar.id).map((s) => conflicts.battles.find((b) => b.id === s.id)!)
        : [],
    [conflicts, chosenWar],
  )

  // A war just chosen comes into view: its line is what there is to point at.
  useEffect(() => {
    if (stops.length) setFocus(around(stops))
  }, [stops])

  /** Which of a war's belligerents the map can actually draw, by the name the war uses. */
  const drawable = useMemo(
    () =>
      chosenWar && loaded
        ? matchSides(
            chosenWar.sides,
            new Set(loaded.features.features.map((f) => f.properties.NAME)),
          )
        : new Map<string, string>(),
    [chosenWar, loaded],
  )
  const atWar = useMemo(() => {
    if (!litWar || !loaded) return new Set<string>()
    return realmsAtWar(
      litWar.sides,
      new Set(loaded.features.features.map((f) => f.properties.NAME)),
    )
  }, [litWar, loaded])

  // Only one of the two is ever open, so they share the one summary.
  const reading = battle ?? chosenWar
  useEffect(() => {
    setStory(undefined)
    if (!reading) return
    // A megabyte nobody needs until a battle is in sight. Without it the cards say less.
    loadFacts().then(setFacts).catch(() => {})
    // Wars taken from Correlates of War have no Wikidata entity to read.
    if (!/^Q\d+$/.test(reading.id)) return setStory(null)
    let current = true
    loadSummary(reading.id)
      .then((text) => current && setStory(text ?? null))
      .catch(() => current && setStory(null))
    return () => {
      current = false
    }
  }, [reading])

  // A searched-for realm can only be selected once its own snapshot has arrived —
  // until then `loaded` still holds the year we came from.
  useEffect(() => {
    if (!loaded || !wanted || loaded.year !== nearestSnapshot(wanted.year, snapshots)) return
    const match =
      'lon' in wanted
        ? realmAt(loaded.features, wanted.lon, wanted.lat)
        : biggestNamed(loaded.features, wanted.name)
    if (match) setSelected(match)
    if ('lon' in wanted) setFocus(around([wanted]))
    else if (match) setFocus(match)
    setWanted(null)
  }, [loaded, wanted, snapshots])

  const index = useMemo(
    () =>
      lookup({
        realms: names.length && snapshots.length ? findable(names, snapshots, LAST) : [],
        battles: conflicts.battles,
        wars: conflicts.wars,
        cities,
        finds: BREAKTHROUGHS,
      }),
    [names, snapshots, conflicts, cities],
  )

  /** Closes whatever is open, so that one thing at a time has the panel. */
  const clear = () => {
    setSelected(null)
    setBattle(null)
    setChosenWar(null)
    setFound(null)
    setSpot(null)
    setHover(null)
    setNarrating(false)
    setCaption(null)
  }

  const goTo = (place: Spot) => {
    clear()
    setYear(place.year)
    setSpot(place)
    setWanted(place)
  }

  const pick = async (hit: Suggestion) => {
    setMissed(null)
    if (hit.kind === 'year') return setYear(hit.year)
    if (hit.kind === 'city') return goTo({ ...hit.city, year: hit.year })
    if (hit.kind !== 'person') {
      clear()
      setYear(hit.year)
      if (hit.kind === 'realm') setWanted({ name: hit.name, year: hit.year })
      // Its battles bring it into view, where it has any.
      if (hit.kind === 'war') setChosenWar(hit.war)
      if (hit.kind === 'battle') {
        setBattle(hit.battle)
        setFocus(around([hit.battle]))
      }
      if (hit.kind === 'find') {
        const [lon, lat] = hit.find.at
        setFindsOn(true)
        setFound(hit.find)
        setFocus(around([{ lon, lat }]))
      }
      return
    }
    setLooking(true)
    try {
      const placed = await placePerson(hit.qid, hit.label, LAST)
      if (placed) goTo(placed)
      else setMissed(`Wikidata has no single year and place for ${hit.label}’s birth or death since ${FIRST}.`)
    } catch (why) {
      console.error('Could not place them:', why)
      setMissed(
        why instanceof DOMException && why.name === 'TimeoutError'
          ? 'Wikidata took too long to answer. Try again in a moment.'
          : "Couldn't reach Wikidata just now.",
      )
    } finally {
      setLooking(false)
    }
  }

  const era = eraOf(year)
  // On the page itself, so the body and every colour worked out from the era's follow it.
  useLayoutEffect(() => {
    document.documentElement.dataset.era = era.id
  }, [era.id])

  const shown = snapshots.length ? nearestSnapshot(year, snapshots) : null
  const reach = useMemo(
    () =>
      selected && shown !== null
        ? reachOf(names, selected.properties.NAME, shown, snapshots, year)
        : undefined,
    [names, selected, shown, snapshots, year],
  )
  const status = selected && statusOf(selected.properties, year)
  const blank = selected?.properties.NAME === UNRECORDED
  const land =
    transfers && status && reach?.since && shown !== null
      ? landSince(transfers, {
          names: [status.name, selected.properties.NAME],
          year,
          shown,
          before: reach.since.year,
          change: reach.since.change,
          unlisted: loaded?.gains.find((g) => g.properties.NAME === statusOf(selected.properties, shown).name)
            ?.properties.unlisted,
        })
      : undefined

  useEffect(() => {
    if (shown === null) return
    let current = true
    // The old selection belongs to the old snapshot's geometry, so drop it.
    setSelected(null)
    loadSurvey(shown)
      .then((survey) => {
        if (current) setLoaded(survey)
        // The slider moves one survey at a time, so have both neighbours ready before it does.
        const at = snapshots.indexOf(shown)
        for (const y of [snapshots[at - 1], snapshots[at + 1]])
          if (y !== undefined) loadSurvey(y).catch((e) => console.warn(`survey ${y}:`, e))
      })
      .catch((e) => console.error(`survey ${shown}:`, e))
    return () => {
      current = false
    }
  }, [shown, snapshots])

  useEffect(() => {
    setPage(null)
    setRulers(null)
    setEvents(null)
    setFailed(false)
    // Whether a Wikipedia match can be this realm depends on the year, so the lookup
    // waits for the snapshot year and runs again when it changes.
    if (!selected || shown === null || blank) return
    let current = true
    loadPage(selected.properties, shown, status?.page)
      .then((p) => current && setPage(p))
      .catch(() => current && setFailed(true))
    return () => {
      current = false
    }
  }, [selected, shown, status?.page])

  // Events are keyed on the snapshot year, not the slider, so dragging doesn't fire a query
  // a tick; rulers come back for all years at once. These queries are slow, so they fill in behind the page.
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
        loadRulers(qid)
          .then((r) => current && setRulers(r))
          .catch(() => current && setRulers([]))
      })
    return () => {
      current = false
    }
  }, [page, shown])

  const inOffice = useMemo(() => rulersAt(rulers ?? [], year), [rulers, year])

  // The province layer is heavier than the rest of the map put together, so nothing is
  // fetched until someone asks to see it.
  const [provincesOn, setProvincesOn] = useState(false)
  const modern = shown !== null && shown >= MODERN
  const [atlases, setAtlases] = useState<{ old?: Atlas; modern?: Atlas }>({})
  const atlas = modern ? atlases.modern : atlases.old

  useEffect(() => {
    if (!provincesOn) return
    let current = true
    const fetchInto = (which: boolean) =>
      loadAtlas(which).then((got) => {
        const key = which ? 'modern' : 'old'
        if (current) setAtlases((had) => (had[key] ? had : { ...had, [key]: got }))
      })
    // The set on screen first, then the other, so sliding across 1994 has nothing to wait for.
    fetchInto(modern)
      .catch((e) => {
        console.error('provinces:', e)
        if (current) setProvincesOn(false)
      })
      .then(() => fetchInto(!modern))
      .catch((e) => console.error('provinces:', e))
    return () => {
      current = false
    }
  }, [provincesOn, modern])

  return (
    <div className={battle || chosenWar || selected || found ? 'app reading' : 'app'}>
      <SearchBar
        index={index}
        year={year}
        lastYear={LAST}
        busy={looking}
        missed={missed}
        note={spot?.year === year ? spot.note : undefined}
        onPick={pick}
      />

      <WorldMap
        features={loaded?.features}
        drawn={loaded?.drawn}
        selected={selected}
        focus={focus}
        battles={fought}
        allBattles={conflicts.battles}
        atWar={atWar}
        year={year}
        warId={litWar?.id}
        still={!!chosenWar && litWar === chosenWar && !narrating}
        picked={battle?.id}
        cities={cities}
        spot={spot?.year === year ? spot : null}
        gainsYear={loaded?.year}
        atlas={provincesOn ? atlas : undefined}
        atlases={provincesOn ? atlases : undefined}
        snapshot={shown}
        onHover={(realm, at, ruler) =>
          setHover(
            realm
              ? {
                  title: statusOf(realm.properties, year).name,
                  // With provinces on, the card says who held this exact ground, which can
                  // differ from the realm drawn there — that difference is the point. When
                  // both sources agree, saying so twice reads like a mistake.
                  note: ruler && ruler !== realm.properties.NAME
                    ? `held by ${ruler}${shown === year ? '' : ` in ${shown}`}`
                    : rulerLine(statusOf(realm.properties, year)),
                  ...at,
                }
              : null,
          )
        }
        onSelect={(realm) => {
          clear()
          setSelected(realm)
        }}
        // A chosen war has the map to itself.
        findsOn={findsOn && !chosenWar}
        found={found}
        onFindHover={(find, at) =>
          setHover(find ? { title: find.name, note: `${find.year} · ${find.place}`, ...at } : null)
        }
        onFindPick={(find) => {
          clear()
          setFound(find)
        }}
        narrate={narrating}
        onCaption={setCaption}
        onGroundHover={(ground, at) =>
          setHover(ground ? { title: ground.province, note: `held by ${ground.ruler}${shown === year ? '' : ` in ${shown}`}`, ...at } : null)
        }
        onBattleHover={(hit, at) =>
          setHover(
            hit
              ? {
                  title: hit.name,
                  note: [whenFought(hit), facts[hit.id]?.result].filter(Boolean).join(' · '),
                  ...at,
                }
              : null,
          )
        }
        onBattlePick={(hit) => {
          clear()
          // A battle on the war's own line keeps the war, and its line, behind the card.
          if (stops.includes(hit)) setChosenWar(chosenWar)
          setBattle(hit)
        }}
      />

      {/* The year, big and faint in the corner, as the documentary maps carry it. */}
      <p className="stamp" aria-hidden="true">
        {year}
        <span>{era.name}</span>
      </p>

      {hover && (
        <div className="peek" style={{ left: hover.x + 14, top: hover.y + 14 }}>
          <h2>{hover.title}</h2>
          {hover.note && <p>{hover.note}</p>}
        </div>
      )}

      {battle && (
        <aside className="panel fighting">
          <button className="close" onClick={() => setBattle(null)} aria-label="Close">
            ×
          </button>
          <header>
            {chosenWar && (
              <button className="back" onClick={() => setBattle(null)}>
                ‹ {chosenWar.name}
              </button>
            )}
            <h1>{battle.name}</h1>
            <p className="sub">{whenFought(battle)}</p>
            {facts[battle.id]?.when && (
              <p className="sub">
                Wikipedia says {facts[battle.id].when!.map(dateText).join(' – ')}
                {!!calendarGap(battle.day, facts[battle.id].when![0]) &&
                  `, ${calendarGap(battle.day, facts[battle.id].when![0])} days apart like the old calendar and ours`}
              </p>
            )}
          </header>
          {chosenWar && (
            <nav className="step">
              {[-1, 1].map((by) => {
                const here = stops.indexOf(battle)
                const to = stops[here + by]
                return (
                  <button
                    key={by}
                    disabled={!to}
                    onClick={() => {
                      setBattle(to)
                      // Bring the stretch of line between the two into view.
                      setFocus(around([battle, to]))
                    }}
                  >
                    {by < 0 ? '‹ ' : ''}
                    {to?.name ?? (by < 0 ? 'First battle' : 'Last battle')}
                    {by > 0 ? ' ›' : ''}
                  </button>
                )
              })}
            </nav>
          )}
          {facts[battle.id] && <BattleFacts facts={facts[battle.id]} />}
          <div className="story">
            {story === undefined && <p className="note">Reading Wikipedia…</p>}
            {story === null && <p className="note">Wikipedia has no article for this one.</p>}
            {story && <p>{story}</p>}
            <p className="caveat">
              Source:{' '}
              <a
                href={`https://www.wikidata.org/wiki/${battle.id}`}
                target="_blank"
                rel="noreferrer"
              >
                Wikidata
              </a>
              {facts[battle.id] && ' and Wikipedia’s fact box, which doesn’t say who attacked'}, read
              automatically.
            </p>
          </div>
        </aside>
      )}

      {found && (
        <aside className="panel found">
          <button className="close" onClick={() => setFound(null)} aria-label="Close">
            ×
          </button>
          <header>
            <h1>{found.name}</h1>
            <p className="sub">
              {found.year} · {found.place}
            </p>
          </header>
          <div className="story">
            <p>{found.story}</p>
            {found.pin && <p className="note">{found.pin}</p>}
            <p className="caveat">
              The pin says where this happened, not who had it afterwards. Source:{' '}
              <a
                href={`https://en.wikipedia.org/wiki/${encodeURIComponent(found.article)}`}
                target="_blank"
                rel="noreferrer"
              >
                Wikipedia
              </a>
              , read on 22 December 2026.
            </p>
          </div>
        </aside>
      )}

      {narrating && (
        <div className="caption">
          <p>{caption ?? ' '}</p>
          <button
            onClick={() => {
              window.speechSynthesis?.cancel()
              setNarrating(false)
              setCaption(null)
            }}
          >
            Stop
          </button>
        </div>
      )}

      {chosenWar && !battle && !narrating && (
        <aside className="panel fighting">
          <button className="close" onClick={() => setChosenWar(null)} aria-label="Close">
            ×
          </button>
          <header>
            <h1>{chosenWar.name}</h1>
            <p className="sub">
              {!chosenWar.to
                ? `from ${chosenWar.from}`
                : chosenWar.to === chosenWar.from
                  ? chosenWar.from
                  : `${chosenWar.from}–${chosenWar.to}`}
            </p>
          </header>
          {stops.length > 0 && (
            <button
              className="play"
              onClick={() => {
                // Back to the whole war, with the panel gone and the map's full width to use.
                setFocus(around(stops))
                setNarrating(true)
              }}
            >
              ▶ Play the campaign
            </button>
          )}
          {stops.length > 0 && (
            <p className="note">
              Point at a battle on the line to single it out; click it to read what happened.
            </p>
          )}
          <div className="story">
            {story === undefined && <p className="note">Reading Wikipedia…</p>}
            {story === null && <p className="note">No article to read for this one.</p>}
            {story && <p>{story}</p>}
          </div>

          <h2>Who fought</h2>
          {chosenWar.sides.length ? (
            <ul className="sides">
              {chosenWar.sides.map((side) => (
                <li key={side} className={drawable.has(side) ? 'onMap' : undefined}>
                  {side}
                </li>
              ))}
            </ul>
          ) : (
            <p className="note">No belligerents recorded for this war.</p>
          )}
          {chosenWar.sides.length > 0 && chosenWar.source === 'wikidata' && (
            <p className="note">As Wikidata lists them, which can leave some out.</p>
          )}
          {chosenWar.sides.some((side) => !drawable.has(side)) && (
            <p className="note">
              Faded names aren’t lit on the map: we couldn’t be sure which land was theirs that year.
            </p>
          )}
          {!stops.length && (
            <p className="note">
              No dated battle in our data names this war, so there is no campaign to play.
            </p>
          )}
          <p className="caveat">
            {stops.length > 0 &&
              'The line joins this war’s battles by date, its twelve best known where there are more. It isn’t the road an army took, and the battle records don’t say who attacked. '}
            The story is Wikipedia’s. {CREDITS}
          </p>
          <p className="caveat">
            {chosenWar.source === 'wikidata' ? (
              <>
                Source:{' '}
                <a
                  href={`https://www.wikidata.org/wiki/${chosenWar.id}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Wikidata
                </a>
                , read automatically.
              </>
            ) : (
              <>Source: the Correlates of War inter-state series.</>
            )}
          </p>
        </aside>
      )}

      {warring.length > 0 && !narrating && (
        <div className={warsOpen ? 'wars open' : 'wars'} onMouseLeave={() => setWarHover(null)}>
          <h2>
            <button aria-expanded={warsOpen} onClick={() => setWarsOpen((open) => !open)}>
              {warring.length === 1 ? 'One war underway' : `${warring.length} wars underway`} in {year}
            </button>
          </h2>
          <ul>
            {warring.slice(0, 8).map((war) => (
              <li
                key={war.id}
                className={war === litWar ? 'on' : undefined}
                onMouseEnter={() => setWarHover(war)}
                onClick={() => {
                  clear()
                  setChosenWar(war)
                }}
              >
                <span className="name">{war.name}</span>
                <span className="span">
                  {war.from}–{war.to ?? ''}
                </span>
              </li>
            ))}
          </ul>
          {warring.length > 8 && <p className="more">and {warring.length - 8} more</p>}
        </div>
      )}

      {selected && status && (
        <aside
          className="panel"
          style={
            {
              '--realm': fillOf(loaded?.drawn, loaded?.features.features.indexOf(selected) ?? -1),
            } as React.CSSProperties
          }
        >
          <button className="close" onClick={clear} aria-label="Close">
            ×
          </button>
          <header>
            <h1>{status.name}</h1>
            <p className="sub">
              {year}
              {shown !== year && `, on borders surveyed in ${shown}`}
            </p>
            {status.under.length > 0 && (
              <p className="sub">
                {status.how} <strong>{listed(status.under)}</strong>
              </p>
            )}
          </header>
          {status.note && <p className="note">{status.note}</p>}
          {year >= 1939 && year <= 1945 && (
            <p className="note">Most wartime occupations of 1939 to 1945 aren’t shown.</p>
          )}

          {reach && (
            <>
              <h2>Reach in {year}</h2>
              <dl className="reach">
                <dt>Home land</dt>
                <dd>
                  <strong>{km2(reach.home)}</strong>
                  <Rank place={reach.homeRank} of={reach.realms} among="on the map" />
                </dd>
                {reach.empire && (
                  <>
                    <dt>
                      With the {reach.empire.subjects}{' '}
                      {reach.empire.subjects === 1 ? 'realm' : 'realms'} it ruled, protected or occupied
                    </dt>
                    <dd>
                      <strong>{km2(reach.empire.whole)}</strong>
                      <Rank place={reach.empire.rank} of={reach.empire.rulers} among="that rule others" />
                    </dd>
                  </>
                )}
              </dl>
              <p className="caveat">
                Measured from the borders surveyed in {shown}.
                {reach.empire &&
                  ' They don’t mark every colony as one, so the total with subjects can run low.'}
              </p>
              {land && (
                <>
                  <h2>Land won and lost since {land.from}</h2>
                  {land.told.length > 0 ? (
                    <ul className="transfers">
                      {[...land.told]
                        .sort((a, b) => (b.km2 ?? 0) - (a.km2 ?? 0))
                        .slice(0, MOST_TOLD)
                        .sort((a, b) => a.year - b.year)
                        .map((t, i) => (
                          <li key={i}>
                            <span className="when">{t.year}</span>{' '}
                            {t.sign && (
                              <strong className={t.sign === '+' ? 'gained' : 'lost'}>
                                {t.sign}
                                {t.km2 ? km2(t.km2) : ' land'}
                              </strong>
                            )}{' '}
                            {t.text}
                          </li>
                        ))}
                    </ul>
                  ) : (
                    land.covered && <p>No transfer recorded.</p>
                  )}
                  {land.told.length > MOST_TOLD && (
                    <p className="caveat">And {land.told.length - MOST_TOLD} smaller ones.</p>
                  )}
                  {reach.since?.change === undefined && !land.told.length && (
                    <p>New: no realm by this name on the {reach.since?.year} map.</p>
                  )}
                  {land.note && <p className="note">{land.note}</p>}
                  <p className="caveat">
                    From the{' '}
                    <a href="https://correlatesofwar.org/data-sets/territorial-change" target="_blank" rel="noreferrer">
                      Correlates of War list of land transfers
                    </a>
                    , which starts in 1816. Sizes are its own estimates.
                  </p>
                </>
              )}
            </>
          )}

          {failed && <p className="note">Couldn't reach Wikipedia just now.</p>}
          {blank && <p className="note">Our source draws no borders here for this time. That says nothing about who lived and ruled here.</p>}
          {!blank && !failed && !page && <p className="note">Reading Wikipedia…</p>}

          {page && (
            <div className="story">
              {page.thumbnail && <img className="plate" src={page.thumbnail} alt="" />}
              {page.extract && <p>{page.extract}</p>}
              {!page.qid && <p className="note">No Wikipedia match for this name.</p>}

              {page.qid && !events && <p className="note">Reading Wikidata…</p>}

              {inOffice.length > 0 && (
                <>
                  <h2>Who ruled</h2>
                  <ul className="figures">
                    {inOffice.map((ruler) => (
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
                  <h2>Around {shown}</h2>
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

              {rulers && events && !inOffice.length && !events.length && (
                <p className="note">Wikidata has no rulers or events recorded for this year.</p>
              )}

              {page.qid && (
                <p className="caveat">
                  Sources:{' '}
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
                  , read automatically.
                </p>
              )}
            </div>
          )}
        </aside>
      )}

      <div className="years">
        <div className="read">
          <span className="year">{year}</span>
          <i className="era">{era.name}</i>
          <span className="note">
            {[
              conflicts.battles.length > 0 && `${fought.length} ${fought.length === 1 ? 'battle' : 'battles'}`,
              fightingIn,
              shown === null ? 'loading…' : shown === year ? 'borders surveyed this year' : `borders from ${shown}`,
            ].filter(Boolean).join(' · ')}
          </span>
          <button className="layer" aria-pressed={findsOn} onClick={() => setFindsOn((on) => !on)}>
            Breakthroughs
          </button>
          <button
            className="layer"
            aria-pressed={provincesOn}
            onClick={() => setProvincesOn((on) => !on)}
          >
            Provinces
          </button>
        </div>
        <Timeline conflicts={conflicts} year={year} first={FIRST} last={LAST} onYear={setYear} />
      </div>
    </div>
  )
}
