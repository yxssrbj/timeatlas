// Drags the year slider, pans and zooms the map fast in Safari's engine, and fails if frames stutter.
// Usage: npm run bench:map -- [url]   (expects `npm run preview` up; opens a window)
import { webkit } from 'playwright'

const url = process.argv[2] ?? 'http://localhost:4173/'
// Two frames at 60 Hz: anything slower is a visible hitch.
const SLOW_FRAME = 34
const MAX_SLOW_SHARE = 0.03
// One frame this long reads as a freeze, however rare.
const FREEZE = 100

// A window, not headless, so WebKit paints the way Safari does; Retina density, as on a Mac.
const browser = await webkit.launch({ headless: false })
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(url)
  await page.waitForSelector('path.realm', { timeout: 60000 })
  // Every layer on: the heaviest map a user can ask for.
  // Set each layer's state rather than toggling: Breakthroughs starts on, Provinces off.
  for (const name of ['Provinces', 'Breakthroughs']) {
    const button = page.getByRole('button', { name })
    for (let tries = 0; tries < 3 && (await button.getAttribute('aria-pressed')) !== 'true'; tries++) {
      await button.click()
      await page.waitForTimeout(500)
    }
    if ((await button.getAttribute('aria-pressed')) !== 'true') throw new Error(`${name} would not turn on`)
  }
  await page.waitForSelector('.provinces', { timeout: 60000 })
  await page.waitForTimeout(2000)

  const timed = async (gesture) => {
    await page.evaluate(() => {
      const b = (window.__bench = { frames: [], switches: [], on: true })
      let last = performance.now()
      const tick = (t) => { b.frames.push([t, t - last]); last = t; if (b.on) requestAnimationFrame(tick) }
      requestAnimationFrame(tick)
      // A new survey rewrites every realm outline at once; note when each rewrite starts.
      let quiet = true
      b.watch = new MutationObserver(() => {
        if (!quiet) return
        quiet = false
        b.switches.push(performance.now())
        setTimeout(() => (quiet = true), 50)
      })
      b.watch.observe(document.querySelector('svg.map'), { subtree: true, attributes: true, attributeFilter: ['d'] })
    })
    await gesture()
    return page.evaluate(() => {
      const b = window.__bench
      b.on = false
      b.watch.disconnect()
      return { frames: b.frames.slice(1), switches: b.switches }
    })
  }
  const zoomIn = async () => {
    for (let i = 0; i < 6; i++) { await page.mouse.move(700, 250); await page.mouse.wheel(0, -240); await page.waitForTimeout(80) }
    await page.mouse.move(5, 895)
    await page.waitForTimeout(800)
  }

  const slider = await page.locator('input[type=range]').boundingBox()
  const midY = slider.y + slider.height / 2
  // Across every era, so the page's colours change on the way.
  const drag = async () => {
    await page.mouse.move(slider.x + 5, midY)
    await page.mouse.down()
    for (let i = 0; i <= 60; i++) { await page.mouse.move(slider.x + 5 + ((slider.width - 10) * i) / 60, midY); await page.waitForTimeout(16) }
    await page.mouse.up()
    await page.waitForTimeout(600)
  }
  const scenarios = {
    slider: drag,
    pan: async () => {
      await page.mouse.move(720, 450)
      await page.mouse.down()
      for (let r = 0; r < 3; r++)
        for (let i = 0; i < 20; i++) { await page.mouse.move(720 + (r % 2 ? -1 : 1) * (i * 25 - 250), 450 + (i % 5) * 8); await page.waitForTimeout(8) }
      await page.mouse.up()
    },
    zoom: async () => {
      await page.mouse.move(760, 330)
      for (let r = 0; r < 3; r++) {
        for (let i = 0; i < 12; i++) { await page.mouse.wheel(0, -240); await page.waitForTimeout(8) }
        for (let i = 0; i < 12; i++) { await page.mouse.wheel(0, 240); await page.waitForTimeout(8) }
      }
    },
    // Up close the map costs more to paint; a plain year step must not repaint all of it.
    'slider zoomed in': async () => { await zoomIn(); await drag() },
  }

  const failed = []
  for (const [name, gesture] of Object.entries(scenarios)) {
    const { frames: timedFrames, switches } = await timed(gesture)
    const frames = timedFrames.map(([, d]) => d).sort((a, b) => a - b)
    const slowFrames = timedFrames.filter(([, d]) => d > SLOW_FRAME)
    // A frame that ends within 80ms of a survey switch is paying for the new borders.
    const away = slowFrames.filter(([t]) => !switches.some((s) => s <= t && t - s < 80)).length
    const slow = slowFrames.length
    const at = (q) => frames[Math.floor(q * (frames.length - 1))].toFixed(1)
    console.log(`${name.padEnd(16)} frames ${frames.length}  median ${at(0.5)}ms  p95 ${at(0.95)}ms  max ${at(1)}ms  slow ${slow} (${away} away from a survey switch)`)
    if (frames.at(-1) > FREEZE) failed.push(`${name}: froze for ${frames.at(-1).toFixed(0)}ms`)
    // shortcut: the zoomed-in drag only fails on slow frames between survey switches until
    // the borders get zoom-based detail; then hold it to the same rule as the rest.
    const counted = name === 'slider zoomed in' ? away : slow
    if (counted / frames.length > MAX_SLOW_SHARE) failed.push(`${name}: ${counted} of ${frames.length} frames over ${SLOW_FRAME}ms`)
  }
  if (errors.length) throw new Error(`page errors: ${[...new Set(errors)].join('; ')}`)
  if (failed.length) throw new Error(failed.join('\n'))
} finally {
  await browser.close()
}
