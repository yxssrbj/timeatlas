// Zooms and drags the map in a real browser and fails if frames stutter.
// Usage: npm run bench:map -- [url]   (expects `npm run preview` up; opens a window)
import { chromium } from 'playwright'

const url = process.argv[2] ?? 'http://localhost:4173/'
// Two frames at 60 Hz: anything slower is a visible hitch.
const SLOW_FRAME = 34
const MAX_SLOW_SHARE = 0.03

// Headless paints in software and swamps what users feel; a window uses the real GPU.
const browser = await chromium.launch({ headless: false })
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  // A 4x slower CPU stands in for a mid-range phone or an older laptop.
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  await page.goto(url)
  await page.waitForSelector('path.realm', { timeout: 60000 })
  await page.waitForTimeout(2500)

  const gesture = async () => {
    await page.evaluate(() => {
      const b = (window.__bench = { frames: [], on: true })
      let last = performance.now()
      const tick = (t) => { b.frames.push(t - last); last = t; if (b.on) requestAnimationFrame(tick) }
      requestAnimationFrame(tick)
    })
    await page.mouse.move(720, 450)
    for (let i = 0; i < 20; i++) { await page.mouse.wheel(0, -120); await page.waitForTimeout(16) }
    await page.mouse.down()
    for (let i = 0; i < 60; i++) { await page.mouse.move(720 - i * 6, 450 - i * 2); await page.waitForTimeout(8) }
    await page.mouse.up()
    for (let i = 0; i < 20; i++) { await page.mouse.wheel(0, 120); await page.waitForTimeout(16) }
    return page.evaluate(() => { window.__bench.on = false; return window.__bench.frames.slice(1) })
  }

  const frames = [...(await gesture()), ...(await gesture())].sort((a, b) => a - b)
  const slow = frames.filter((f) => f > SLOW_FRAME).length
  const at = (q) => frames[Math.floor(q * (frames.length - 1))].toFixed(1)
  console.log(`frames ${frames.length}  median ${at(0.5)}ms  p95 ${at(0.95)}ms  max ${at(1)}ms  slow ${slow}`)
  if (errors.length) throw new Error(`page errors: ${[...new Set(errors)].join('; ')}`)
  if (slow / frames.length > MAX_SLOW_SHARE)
    throw new Error(`${slow} of ${frames.length} frames took over ${SLOW_FRAME}ms`)
} finally {
  await browser.close()
}
