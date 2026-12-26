/** A war told as a campaign, the way the documentaries draw it: one line growing through its
 *  battles in date order, each battle flaring as the line reaches it, the date running
 *  beside the head. It says what came next, not who attacked or which way they marched.
 *
 *  Hovering a war plays it silently, over and over. Once chosen it stands still, whole, so
 *  one battle can be singled out from the rest (`still`). Played from the war panel (`narrate`),
 *  it goes once: the war's opening lines, then a line per battle, read aloud and captioned,
 *  with the line waiting for the voice.
 *
 *  Its own component so the frame clock redraws the line and nothing else: the map
 *  underneath is hundreds of paths and has no business re-rendering every frame. */

import { useEffect, useMemo, useRef, useState } from 'react'
import { geoInterpolate, type GeoProjection } from 'd3-geo'
import { BATTLE_MARK, BOX, CITY_MARK } from './figures.ts'
import { pathOf, type Stop } from './theatre.ts'
import { LIVE_VOICE, RECORDINGS, battleLine, opening, type Script } from './narration.ts'
import { loadSummary } from './wikidata.ts'
import type { City } from './cities.ts'
import { dateText } from './conflicts.ts'

const MOVE = 1.4 // seconds the line takes between two battles
const PAUSE = 1.2 // seconds it holds on each battle when nobody is speaking
const HOLD = 4 // seconds a silent replay stays finished before it plays again
const PER_LEG = 24 // screen points per leg, enough for a great circle to bend smoothly

function useClock(running: boolean) {
  const [now, setNow] = useState(0)
  const frame = useRef(0)
  useEffect(() => {
    if (!running) return
    const began = performance.now()
    const tick = (at: number) => {
      setNow((at - began) / 1000)
      frame.current = requestAnimationFrame(tick)
    }
    frame.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame.current)
  }, [running])
  return now
}

const ease = (x: number) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2)
/** About how long a line takes to say, for when nothing tells us it has been said. */
const readingTime = (text: string) => (text.split(' ').length / 2.6 + 1.5) * 1000

let voice: SpeechSynthesisVoice | undefined
/** The browser's own voice, for a war with no recording. */
function speak(text: string, done: () => void) {
  const synth = window.speechSynthesis
  // No voice (blocked, or none installed): the caption stays up for its reading time.
  const fallback = setTimeout(done, readingTime(text))
  if (!synth || !text) return
  voice ??= (() => {
    const english = synth.getVoices().filter((v) => v.lang.startsWith('en'))
    return (
      english.find((v) => /premium|enhanced/i.test(v.name)) ??
      ['Daniel', 'Serena', 'Google UK English Male', 'Samantha']
        .map((name) => english.find((v) => v.name.startsWith(name)))
        .find((v) => !!v) ??
      english[0]
    )
  })()
  const line = new SpeechSynthesisUtterance(text)
  if (voice) line.voice = voice
  line.onend = () => (clearTimeout(fallback), done())
  synth.speak(line)
}

let playing: HTMLAudioElement | undefined
/** A line in Kokoro's voice, or the browser's voice if it won't play. */
function play(clip: HTMLAudioElement, text: string, done: () => void) {
  playing = clip
  let over = false
  const finish = () => {
    if (over) return
    over = true
    clearTimeout(stall)
    clip.pause()
    done()
  }
  // A clip that never reports its end must not hold the replay forever. Spoken live, the
  // first line also waits for the voice to load, hence the generous margin.
  let stall = setTimeout(finish, readingTime(text) + 20000)
  const timeByLength = () => {
    clearTimeout(stall)
    stall = setTimeout(finish, (clip.duration - clip.currentTime) * 1000 + 2000)
  }
  if (clip.readyState >= 1) timeByLength()
  else clip.onloadedmetadata = timeByLength
  clip.onended = finish
  clip.onerror = () => {
    if (over) return
    over = true
    clearTimeout(stall)
    speak(text, done)
  }
  clip.play().catch(() => clip.onerror?.(new Event('error')))
}

function hush() {
  window.speechSynthesis?.cancel()
  playing?.pause()
}

type Lines = { intro: string; battles: string[]; recorded: boolean }

/** Where each line's audio comes from: the recording, if there is one (npm run
 *  narration), or, in development, Kokoro speaking it live (vite.config.ts). A deployed
 *  war with no recording has none, and the browser's voice reads it. */
function sourcesFor(war: string, stops: Stop[], lines: Lines): (string | undefined)[] {
  const texts = [lines.intro, ...lines.battles]
  if (lines.recorded) return ['intro', ...stops.map((b) => b.id)].map((name) => `${RECORDINGS}/${war}/${name}.m4a`)
  if (import.meta.env.DEV) return texts.map((t) => `${LIVE_VOICE}?text=${encodeURIComponent(t)}`)
  return texts.map(() => undefined)
}

/** What the narrator says for this war: the recorded script if there is one, else the same
 *  lines read live from Wikipedia. */
async function linesFor(war: string, stops: Stop[]): Promise<Lines> {
  const script: Script | undefined = await fetch(`${RECORDINGS}/${war}/script.json`)
    .then((r) => (r.ok ? r.json() : undefined))
    .catch(() => undefined)
  if (script && stops.every((b) => b.id in script.battles))
    return { intro: script.intro, battles: stops.map((b) => script.battles[b.id]), recorded: true }
  const [intro, ...battles] = await Promise.all(
    [war, ...stops.map((b) => b.id)].map((id) => loadSummary(id).catch(() => undefined)),
  )
  return { intro: opening(intro, 2), battles: stops.map((b, i) => battleLine(b.name, battles[i])), recorded: false }
}

type Props = {
  stops: Stop[]
  war: string
  towns: City[]
  projection: GeoProjection
  size: number
  narrate: boolean
  onCaption: (text: string | null) => void
  still: boolean
  /** The battle whose card is open. */
  picked: string | undefined
  onPoint: (battle: string | null, at: { x: number; y: number }) => void
  onPick: (battle: string) => void
}

export default function Replay({ stops, war, towns, projection, size, narrate, onCaption, still, picked, onPoint, onPick }: Props) {
  const now = useClock(!still)
  const [pointed, setPointed] = useState<string | null>(null)

  // Each leg as a run of screen points, so the line can be drawn up to any point on it. Leg
  // i leads to stop i; the first battle has nothing before it, so its leg goes nowhere.
  const legs = useMemo(
    () =>
      stops.map((to, i) => {
        const along = geoInterpolate(stops[Math.max(0, i - 1)].at, to.at)
        return Array.from({ length: PER_LEG + 1 }, (_, k) => projection(along(k / PER_LEG)) as [number, number])
      }),
    [stops, projection],
  )

  // Town names that would sit on one another are left off: a smudge of labels is no map.
  const named = useMemo(() => {
    const taken: number[][] = []
    const keep = new Set<string>()
    for (const town of towns) {
      const spot = projection([town.lon, town.lat])
      if (!spot) continue
      const font = size * 0.55
      const box = [spot[0], spot[1] - font, spot[0] + town.name.length * font * 0.55 + font, spot[1] + font * 0.4]
      if (taken.some((t) => box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1])) continue
      taken.push(box)
      keep.add(town.id)
    }
    return keep
  }, [towns, projection, size])

  const [lines, setLines] = useState<Lines>()
  // Every line's audio starts loading at once, in order, so the next is ready before the
  // current one ends: spoken live, a line takes a few seconds to make.
  const clips = useRef<(HTMLAudioElement | undefined)[]>([])
  useEffect(() => {
    if (!narrate) return
    let live = true
    linesFor(war, stops).then((l) => {
      if (!live) return
      clips.current = sourcesFor(war, stops, l).map((src) => {
        if (!src) return undefined
        const clip = new Audio(src)
        clip.preload = 'auto'
        return clip
      })
      setLines(l)
    })
    return () => {
      live = false
      // Clips still loading hold every connection to the server, and the next replay waits on them.
      for (const clip of clips.current) {
        if (!clip) continue
        clip.onerror = null
        clip.removeAttribute('src')
        clip.load()
      }
      clips.current = []
    }
  }, [narrate, war, stops])

  // The replay is a run of stages: [intro], then a march and a halt for each battle, then
  // the finished campaign. A march takes MOVE; a halt lasts as long as its line is spoken,
  // or PAUSE in silence.
  const began = useRef(performance.now() / 1000)
  const [stage, setStage] = useState({ at: narrate ? 0 : 1, since: 0, said: -1 })
  const last = 2 * legs.length + 1
  const elapsed = now - stage.since

  useEffect(() => {
    if (still || !legs.length || (narrate && !lines)) return
    const at = stage.at
    const next = () =>
      setStage((s) => (s.at === at ? { at: at + 1, since: performance.now() / 1000 - began.current, said: -1 } : s))
    if (at === last) {
      if (narrate) onCaption(null)
      else if (elapsed > HOLD) setStage({ at: 1, since: now, said: -1 })
      return
    }
    if (at % 2 === 1) {
      if (at === 1 || elapsed >= MOVE) next()
      return
    }
    if (!narrate) {
      if (elapsed >= PAUSE) next()
      return
    }
    if (stage.said === at) return
    setStage((s) => ({ ...s, said: at }))
    const text = at === 0 ? lines!.intro : lines!.battles[at / 2 - 1]
    onCaption(text || null)
    if (!text) return void setTimeout(next, PAUSE * 1000)
    const clip = clips.current[at / 2]
    if (clip) play(clip, text, next)
    else speak(text, next)
  })
  useEffect(() => hush, [])

  if (!legs.length) return null
  const at = still ? last : stage.at
  const marching = at % 2 === 1 && at !== last
  const halt = at > 0 && at % 2 === 0
  const leg = at === 0 ? -1 : Math.min(legs.length - 1, Math.floor((at - 1) / 2))
  const f = marching ? ease(Math.min(1, elapsed / MOVE)) : 1
  const reached = at === 0 ? 0 : marching ? leg : leg + 1

  // The line so far, a leg at a time, so one can be singled out.
  const far = (projection([179.9, 0])![0] - projection([-179.9, 0])![0]) / 2
  const drawn = legs.slice(0, leg + 1).map((l, i) => {
    if (i < leg || !marching) return l
    const upto = f * PER_LEG
    const k = Math.floor(upto)
    const line = l.slice(0, k + 1)
    if (k < PER_LEG && Math.abs(l[k + 1][0] - l[k][0]) < far) {
      const [a, b] = [l[k], l[k + 1]]
      line.push([a[0] + (b[0] - a[0]) * (upto - k), a[1] + (b[1] - a[1]) * (upto - k)])
    }
    return line
  })
  const d = (line: [number, number][]) => pathOf(line, far)
  // Pointing at a battle or at the leg leading to it singles out both.
  const focus = still ? stops.findIndex((b) => b.id === (pointed ?? picked)) : -1
  const shade = (i: number) => (focus < 0 ? '' : i === focus ? ' lit' : ' dim')
  const headed = focus < 0 ? drawn.length - 1 : focus
  const tip = drawn[headed]
  const [hx, hy] = tip?.at(-1) ?? [0, 0]
  const [px, py] = tip?.at(-3) ?? [0, 0]
  const heading = (Math.atan2(hy - py, hx - px) * 180) / Math.PI

  // The date beside the head runs on from one battle's day to the next.
  const from = Date.parse(stops[Math.max(0, leg - 1)].day)
  const to = Date.parse(stops[Math.max(0, leg)].day)
  const date = still || leg < 0 ? '' : dateText(marching && leg > 0 ? from + (to - from) * f : to)

  const scale = size / BOX
  const latest = reached - 1
  const pulse = halt ? (elapsed % 1.6) / 1.6 : 1
  return (
    <g className={focus < 0 ? 'replay' : 'replay focused'}>
      <defs>
        <filter id="replay-glow" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation={size * 0.35} />
        </filter>
      </defs>

      {towns.map((town) => {
        const spot = projection([town.lon, town.lat])
        if (!spot) return null
        return (
          <g key={town.id} className="town">
            <g transform={`translate(${spot[0]}, ${spot[1]}) scale(${scale * 0.6}) translate(${-BOX / 2}, ${-BOX / 2})`}>
              <path d={CITY_MARK} />
            </g>
            {named.has(town.id) && (
              <text x={spot[0] + size * 0.45} y={spot[1] + size * 0.26} fontSize={size * 0.55} strokeWidth={size * 0.13}>
                {town.name}
              </text>
            )}
          </g>
        )
      })}

      {drawn.map((l, i) => i > 0 && (
        <g key={i} className={`leg${shade(i)}`}>
          <path className="trail-glow" d={d(l)} strokeWidth={size * 0.9} filter="url(#replay-glow)" />
          <path className="trail-edge" d={d(l)} strokeWidth={size * 0.5} />
          <path className="trail" d={d(l)} strokeWidth={size * 0.3} />
        </g>
      ))}
      {tip && headed > 0 && (
        <path
          className="tip"
          transform={`translate(${hx}, ${hy}) rotate(${heading}) scale(${size * 0.05})`}
          d="M6,0 L-12,11 L-7,0 L-12,-11 Z"
        />
      )}

      {stops.slice(0, reached).map((b, i) => {
        const spot = projection(b.at)
        if (!spot) return null
        const fresh = still ? i === focus : i === latest
        return (
          <g key={b.id} className={`fight${fresh ? ' now' : ''}${shade(i)}`}>
            {fresh && halt && (
              <>
                <circle className="ring" cx={spot[0]} cy={spot[1]} r={size * (0.4 + 2.6 * pulse)} opacity={1 - pulse} strokeWidth={size * 0.12} />
                {elapsed < 1 && <circle className="burst" cx={spot[0]} cy={spot[1]} r={size * 0.9 * (1 - elapsed)} opacity={1 - elapsed} />}
              </>
            )}
            {still && !fresh ? (
              // Swords this small are a smudge; standing still, a battle is something to aim at.
              <circle className="node" cx={spot[0]} cy={spot[1]} r={size * 0.27} strokeWidth={size * 0.1} />
            ) : (
              <g transform={`translate(${spot[0]}, ${spot[1]}) scale(${scale * (fresh ? 0.9 : 0.5)}) translate(${-BOX / 2}, ${-BOX / 2})`}>
                <path className="swords" d={BATTLE_MARK} />
              </g>
            )}
            {fresh && (
              <text className="fight-name" x={spot[0]} y={spot[1] - size * 0.9} fontSize={size * 0.75} strokeWidth={size * 0.16}>
                {b.name}
              </text>
            )}
          </g>
        )
      })}

      {date && (
        <text className="fight-date" x={hx} y={hy + size * 1.3} fontSize={size * 0.6} strokeWidth={size * 0.14}>
          {date}
        </text>
      )}

      {/* Wide, unseen targets over everything: a line this thin is hard to point at. The
          battles come last, so where lines cross one the battle wins. */}
      {still && (
        <g className="targets">
          {[...legs.entries(), ...stops.entries()].map(([i, what], n) => {
            const on = {
              onMouseMove: (e: React.MouseEvent) => {
                setPointed(stops[i].id)
                onPoint(stops[i].id, { x: e.clientX, y: e.clientY })
              },
              onMouseLeave: () => {
                setPointed(null)
                onPoint(null, { x: 0, y: 0 })
              },
              onClick: () => onPick(stops[i].id),
            }
            if (Array.isArray(what)) return <path key={n} d={d(what)} strokeWidth={size * 0.9} {...on} />
            const spot = projection(what.at)
            return spot && <circle key={n} cx={spot[0]} cy={spot[1]} r={size * 0.6} {...on} />
          })}
        </g>
      )}
    </g>
  )
}
