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
  await page.getByRole('button', { name: 'Provinces' }).click()
  await page.waitForSelector('.provinces', { timeout: 60000 })
  await page.getByRole('button', { name: 'Breakthroughs' }).click()
  await page.waitForTimeout(2000)

  const timed = async (gesture) => {
    await page.evaluate(() => {
      const b = (window.__bench = { frames: [], on: true })
      let last = performance.now()
      const tick = (t) => { b.frames.push(t - last); last = t; if (b.on) requestAnimationFrame(tick) }
      requestAnimationFrame(tick)
    })
    await gesture()
    return page.evaluate(() => { window.__bench.on = false; return window.__bench.frames.slice(1) })
  }

  const slider = await page.locator('input[type=range]').boundingBox()
  const midY = slider.y + slider.height / 2
  const scenarios = {
    // Across every era, so the page's colours change on the way.
    slider: async () => {
      await page.mouse.move(slider.x + 5, midY)
      await page.mouse.down()
      for (let i = 0; i <= 60; i++) { await page.mouse.move(slider.x + 5 + ((slider.width - 10) * i) / 60, midY); await page.waitForTimeout(16) }
      await page.mouse.up()
      await page.waitForTimeout(600)
    },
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
  }

  const failed = []
  for (const [name, gesture] of Object.entries(scenarios)) {
    const frames = (await timed(gesture)).sort((a, b) => a - b)
    const slow = frames.filter((f) => f > SLOW_FRAME).length
    const at = (q) => frames[Math.floor(q * (frames.length - 1))].toFixed(1)
    console.log(`${name.padEnd(7)} frames ${frames.length}  median ${at(0.5)}ms  p95 ${at(0.95)}ms  max ${at(1)}ms  slow ${slow}`)
    if (slow / frames.length > MAX_SLOW_SHARE) failed.push(`${name}: ${slow} of ${frames.length} frames over ${SLOW_FRAME}ms`)
    if (frames.at(-1) > FREEZE) failed.push(`${name}: froze for ${frames.at(-1).toFixed(0)}ms`)
  }
  if (errors.length) throw new Error(`page errors: ${[...new Set(errors)].join('; ')}`)
  if (failed.length) throw new Error(failed.join('\n'))
} finally {
  await browser.close()
}
