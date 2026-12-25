import { useEffect, useState } from 'react'

export type RGBA = [number, number, number, number]
export type Palette = { rgba: Record<string, RGBA>; coastO: number; relief: number }

const TOKENS = ['sea', 'shelf', 'coast', 'line', 'ink', 'unclaimed', ...Array.from({ length: 10 }, (_, i) => `hue-${i + 1}`)]

let ctx: CanvasRenderingContext2D | null = null
/** Any CSS colour as RGBA. The theme's tokens are colour-mix() expressions the GPU can't read,
 *  so a 1px canvas resolves them. */
export function rgbaOf(css: string): RGBA {
  if (!ctx) {
    const canvas = Object.assign(document.createElement('canvas'), { width: 1, height: 1 })
    ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) throw new Error('No 2D canvas to resolve theme colours with')
  }
  ctx.clearRect(0, 0, 1, 1)
  ctx.fillStyle = css
  ctx.fillRect(0, 0, 1, 1)
  const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data
  return [r, g, b, a]
}

function readPalette(probe: HTMLElement): Palette {
  const rgba: Record<string, RGBA> = {}
  for (const name of TOKENS) {
    probe.style.color = `var(--${name})`
    rgba[name] = rgbaOf(getComputedStyle(probe).color)
  }
  const root = getComputedStyle(document.documentElement)
  return { rgba, coastO: Number(root.getPropertyValue('--coast-o')) || 0.75, relief: Number(root.getPropertyValue('--relief')) || 1 }
}

/** The theme's colours as numbers, for the GPU and for picking label tones. The palette fades
 *  for 0.9s when the era changes, so it is followed frame by frame for that long. */
export function usePalette() {
  const [palette, setPalette] = useState<Palette>()
  useEffect(() => {
    const probe = document.body.appendChild(Object.assign(document.createElement('span'), { hidden: true }))
    let frame = 0
    const follow = () => {
      cancelAnimationFrame(frame)
      const until = performance.now() + 1000
      const step = () => {
        setPalette(readPalette(probe))
        if (performance.now() < until) frame = requestAnimationFrame(step)
      }
      step()
    }
    follow()
    const watch = new MutationObserver(follow)
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-era'] })
    return () => {
      watch.disconnect()
      cancelAnimationFrame(frame)
      probe.remove()
    }
  }, [])
  return palette
}
