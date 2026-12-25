import { memo, useMemo, useState } from 'react'
import { BREAKTHROUGHS } from './breakthroughs.ts'
import type { Conflicts } from './conflicts.ts'
import { ERAS } from './look.ts'
import { mainWar, PEAKS, pulseOf } from './timeline.ts'

/** The plot is drawn one unit wide per year and 100 tall, then stretched to its box:
 *  battles rise from this line, wars underway hang below it. */
const BASE = 64

type Pulse = ReturnType<typeof pulseOf>
const heights = ({ battles }: Pulse) => {
  const most = Math.max(1, ...battles)
  // Square roots, so a quiet year still shows beside 1863.
  return battles.map((n) => Math.sqrt(n / most) * BASE)
}

/** Drawn once per load: only the clip over it moves with the year. */
const Plot = memo(function Plot({ pulse, first }: { pulse: Pulse; first: number }) {
  const tall = heights(pulse)
  const most = Math.max(1, ...pulse.wars)
  const wars = pulse.wars.map((n, i) => `L${i + 0.5} ${(BASE + 2 + (n / most) * (98 - BASE)).toFixed(1)}`).join('')
  return (
    <svg viewBox={`0 0 ${tall.length} 100`} preserveAspectRatio="none" aria-hidden="true">
      {ERAS.map((era, e) => (
        // Each era keeps its own accent, whichever one the page is in.
        <g key={era.id} data-era={era.id}>
          <path
            className="fought"
            d={tall
              .slice(era.from - first, ERAS[e + 1] && ERAS[e + 1].from - first)
              .map((h, i) => (h ? `M${era.from - first + i + 0.14} ${BASE}v${-h.toFixed(1)}h0.72V${BASE}z` : ''))
              .join('')}
          />
        </g>
      ))}
      <path className="underway" d={`M0.5 ${BASE + 2}${wars}V${BASE + 2}z`} />
    </svg>
  )
})

const count = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`

/** The year slider, drawn as the centuries it moves through. A real range input lies over the
 *  plot, unseen, so dragging, arrow keys and screen readers work as they do on any slider. */
export function Timeline({ conflicts, year, first, last, onYear }: {
  conflicts: Conflicts
  year: number
  first: number
  last: number
  onYear: (year: number) => void
}) {
  const pulse = useMemo(() => pulseOf(conflicts, first, last), [conflicts, first, last])
  const tall = useMemo(() => heights(pulse), [pulse])
  const [over, setOver] = useState<number | null>(null)
  const span = last - first + 1
  const at = (y: number) => `${((y - first + 0.5) / span) * 100}%`
  const war = useMemo(() => (over === null ? undefined : mainWar(conflicts, over)), [conflicts, over])

  return (
    <div className="pulse">
      <div className="plot">
        <div className="ahead"><Plot pulse={pulse} first={first} /></div>
        <div style={{ clipPath: `inset(0 ${100 - ((year - first + 1) / span) * 100}% 0 0)` }}>
          <Plot pulse={pulse} first={first} />
        </div>
        {PEAKS.map(({ name, year: y, side, major }) => {
          // Clear of every bar the name could reach over, about 40 years either way.
          const near = tall.slice(Math.max(0, y - first - (side === 'after' ? 2 : 40)), y - first + (side === 'before' ? 2 : 40))
          return (
            <span
              key={name}
              className={`peak ${side ?? ''} ${major ? 'major' : ''}`}
              style={{ left: at(y), top: `${BASE - Math.max(0, ...near)}%` }}
            >
              {name}
            </span>
          )
        })}
      </div>
      {Array.from({ length: Math.floor((last - first) / 50) + 1 }, (_, i) => first + i * 50).map((y) => (
        <span key={y} className={y % 100 ? 'tick half' : 'tick'} style={{ left: at(y) }}>{y}</span>
      ))}
      <input
        type="range"
        min={first}
        max={last}
        step={1}
        value={year}
        // The thumb's middle runs from the first year's bar to the last one's.
        style={{ left: `calc(${50 / span}% - 0.5rem)`, right: `calc(${50 / span}% - 0.5rem)` }}
        onChange={(e) => onYear(Number(e.target.value))}
        onPointerDown={() => {
          const root = document.documentElement
          root.dataset.scrubbing = ''
          setOver(null)
          addEventListener('pointerup', () => delete root.dataset.scrubbing, { once: true })
        }}
        onPointerMove={(e) => {
          if (e.buttons || e.pointerType === 'touch') return
          const box = e.currentTarget.parentElement!.getBoundingClientRect()
          const y = first + Math.floor(((e.clientX - box.left) / box.width) * span)
          setOver(Math.min(last, Math.max(first, y)))
        }}
        onPointerLeave={() => setOver(null)}
        aria-label="Year"
      />
      <span className="needle" style={{ left: at(year) }} />
      {over !== null && (
        <div className="tip" style={{ left: `clamp(8rem, ${at(over)}, 100% - 8rem)` }}>
          <b>{over}</b> · {count(pulse.battles[over - first], 'battle')}, {count(pulse.wars[over - first], 'war')}
          {war && <div>{war}</div>}
          {BREAKTHROUGHS.filter((b) => b.year === over).map((b) => <div key={b.name}>{b.name}</div>)}
        </div>
      )}
    </div>
  )
}
