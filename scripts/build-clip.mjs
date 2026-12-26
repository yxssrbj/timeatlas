// Films the years sliding from 1500 to today, for a post on X: 1080p, 30 frames a second.
// Usage: node scripts/build-clip.mjs <file.mp4> [url]   (expects `npm run preview` up, playwright and ffmpeg)
import { webkit } from 'playwright'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const [file, url = 'http://localhost:4173/'] = process.argv.slice(2)
if (!file) throw new Error('say where to save the film: node scripts/build-clip.mjs <file.mp4>')

const FPS = 30
// Each frame gets this long to be drawn and saved, so the page's own fades are slowed to match.
const PER_FRAME = 150
const SLOWER = (PER_FRAME * FPS) / 1000

// [year reached, seconds to slide there, seconds to rest on it]
const LEGS = [[1500, 0, 0.7], [1914, 8.5, 1.8], [1945, 1.8, 1.8], [2026, 2.8, 2.4]]
const ease = (x) => (1 - Math.cos(Math.PI * x)) / 2
const years = []
for (const [i, [to, slide, rest]] of LEGS.entries()) {
  const from = LEGS[i - 1]?.[0] ?? to
  for (let f = 1; f <= slide * FPS; f++) years.push(Math.round(from + (to - from) * ease(f / (slide * FPS))))
  for (let f = 0; f < rest * FPS; f++) years.push(to)
}
const titleAt = years.length - 2.2 * FPS

const frames = mkdtempSync(join(tmpdir(), 'timeatlas-clip-'))
const browser = await webkit.launch()
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 })
  await page.goto(url)
  await page.locator('.realm-label').first().waitFor({ timeout: 30000 })
  const button = page.getByRole('button', { name: 'Breakthroughs' })
  if ((await button.getAttribute('aria-pressed')) === 'true') await button.click()
  const slider = page.locator('.years input[type=range]')
  // Every map is fetched and prepared before filming, so none arrives late.
  const surveys = await page.evaluate(() => fetch('borders/index.json').then((r) => r.json()))
  for (const year of surveys.map((s) => s.year ?? s)) {
    await slider.fill(String(year))
    await page.waitForTimeout(250)
  }
  await slider.fill('1500')
  // At fifty years a second, the usual 2.4 s glow on won land would keep the whole map gold.
  await page.addStyleTag({
    content: `.search, .wars { display: none !important }
      .stamp { color: var(--ink) !important; text-shadow: 0 2px 14px #000c }
      :root { transition-duration: ${900 * SLOWER}ms !important }
      .gain { animation-duration: ${0.5 * SLOWER}s !important }
      .film { position: absolute; z-index: 9; left: 36px; bottom: 232px; color: var(--ink); font-family: var(--serif); text-shadow: 0 2px 14px #000c, 0 0 4px #000a; opacity: 0; transition: opacity ${500 * SLOWER}ms ease }
      .film b { display: block; font-size: 64px; line-height: 1; font-weight: 600 }
      .film span { display: block; margin-top: 10px; font-size: 23px }`,
  })
  await page.evaluate((site) => {
    const film = document.createElement('div')
    film.className = 'film'
    film.innerHTML = '<b>TimeAtlas</b><span>Five centuries of borders and wars</span>'
    film.append(Object.assign(document.createElement('span'), { textContent: site }))
    document.querySelector('.app').append(film)
  }, 'timeatlas-theta.vercel.app')
  await page.waitForTimeout(6000)

  let late = 0
  for (const [i, year] of years.entries()) {
    const began = Date.now()
    if (year !== years[i - 1]) await slider.fill(String(year))
    if (i === titleAt)
      await page.evaluate(() => {
        document.querySelector('.film').style.opacity = 1
        // The title lands on this name.
        for (const sea of document.querySelectorAll('svg text')) if (sea.textContent === 'South Pacific Ocean') sea.style.opacity = 0
      })
    await page.evaluate(() => new Promise((go) => requestAnimationFrame(() => requestAnimationFrame(go))))
    await page.screenshot({ path: join(frames, `${String(i).padStart(4, '0')}.png`) })
    const left = PER_FRAME - (Date.now() - began)
    if (left < 0) late++
    else await page.waitForTimeout(left)
  }
  console.log(`${readdirSync(frames).length} frames, ${late} slower than ${PER_FRAME} ms`)
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(frames, '%04d.png'),
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p',
    '-vf', 'scale=out_color_matrix=bt709:out_range=tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
    '-movflags', '+faststart', file])
} finally {
  await browser.close()
  rmSync(frames, { recursive: true })
}
