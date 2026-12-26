// Uses the map the way a person does, in Safari's engine, and fails on anything that stops answering.
// Usage: npm run e2e:map -- [url]   (expects `npm run preview` up)
import { webkit } from 'playwright'
import assert from 'node:assert/strict'

const url = process.argv[2] ?? 'http://localhost:4173/'
const browser = await webkit.launch()
const results = []
const check = async (name, fn) => {
  try {
    await fn()
    results.push(`ok    ${name}`)
  } catch (e) {
    results.push(`FAIL  ${name}: ${e.message.split('\n')[0]}`)
  }
}

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(url)
  await page.waitForSelector('.realm-label', { timeout: 60000 })
  await page.waitForTimeout(1500)

  const card = async () => ((await page.locator('.peek').count()) ? page.locator('.peek').innerText() : null)
  const view = () => page.locator('svg.map.live > g').getAttribute('transform')
  const centre = async (locator) => {
    const b = await locator.boundingBox()
    return [b.x + b.width / 2, b.y + b.height / 2]
  }
  const closePanel = () => page.locator('aside.panel .close').first().click()
  const provincesButton = page.getByRole('button', { name: 'Provinces' })
  const setProvinces = async (on) => {
    if (((await provincesButton.getAttribute('aria-pressed')) === 'true') !== on) await provincesButton.click()
    if (on) await page.waitForResponse(/provinces\.json/, { timeout: 30000 }).catch(() => {})
    await page.waitForTimeout(1500)
  }
  const boxes = (selector) => page.locator(selector).evaluateAll((els) => els.map((e) => {
    const b = e.getBoundingClientRect()
    return [b.left, b.top, b.right, b.bottom]
  }))

  await check('hovering a country names it', async () => {
    await page.mouse.move(850, 215)
    await page.waitForTimeout(300)
    assert.match((await card()) ?? '', /Ottoman Empire/)
  })
  await check('clicking a country opens its panel', async () => {
    await page.mouse.click(850, 215)
    await page.locator('aside.panel').first().waitFor({ timeout: 3000 })
    await closePanel()
  })
  await check('hovering the sea shows no country', async () => {
    await page.mouse.move(400, 450)
    await page.waitForTimeout(300)
    assert.equal(await card(), null)
  })
  await check('at world zoom, country names are quiet and readable', async () => {
    const loud = await page.locator('.realm-label').evaluateAll((els) => els.flatMap((e) => {
      const { fontSize, fontWeight, strokeWidth } = getComputedStyle(e)
      const k = e.getScreenCTM().a
      return parseFloat(fontSize) * k > 12 || Number(fontWeight) > 400 || parseFloat(strokeWidth) * k > 2.5 ? [e.textContent] : []
    }))
    assert.deepEqual(loud, [], `too heavy: ${loud.join(', ')}`)
    const poor = await unreadable('.realm-label', 4)
    assert.deepEqual(poor, [], `hard to read: ${poor.join(', ')}`)
  })
  await check('at world zoom, every country name sits inside its country', async () => {
    // Each line of a name on its own: the middle of its letters, and both ends.
    const labels = await page.locator('.realm-label').evaluateAll((els) => els.flatMap((e) => {
      const at = (p) => new DOMPoint(p.x, p.y).matrixTransform(e.getScreenCTM())
      const rise = parseFloat(getComputedStyle(e).fontSize) * e.getScreenCTM().a * 0.3
      let from = 0
      return (e.children.length ? [...e.children] : [e]).map((line) => {
        const [a, b] = [at(e.getStartPositionOfChar(from)), at(e.getEndPositionOfChar((from += line.textContent.length) - 1))]
        return { name: [...(e.children.length ? e.children : [e])].map((l) => l.textContent).join(' '), y: a.y - rise, xs: [a.x + 1, (a.x + b.x) / 2, b.x - 1] }
      })
    }))
    const names = new Set(labels.map((l) => l.name))
    for (const empire of ['Manchu Empire', 'Safavid Empire'])
      assert.ok(names.has(empire), `${empire} is not named; shown: ${[...names].join(', ')}`)
    const astray = new Set()
    for (const { name, y, xs } of labels)
      for (const x of xs) {
        // A battle or breakthrough mark on top answers for itself, not for the country.
        if (!(await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.tagName === 'CANVAS', [x, y]))) continue
        await page.mouse.move(x, y)
        await page.waitForTimeout(60)
        if (!((await card()) ?? '').startsWith(name)) astray.add(name)
      }
    assert.deepEqual([...astray], [], `spills out: ${[...astray].join(', ')}`)
  })
  await check('at world zoom, province names stay sparse', async () => {
    await setProvinces(true)
    const n = await page.locator('.province-label').count()
    assert.ok(n <= 10, `${n} province names at world zoom`)
    await setProvinces(false)
  })
  await check('the wheel zooms the map', async () => {
    const before = await view()
    await page.mouse.move(760, 250)
    for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, -120); await page.waitForTimeout(60) }
    await page.waitForTimeout(400)
    assert.notEqual(await view(), before)
  })
  await check('zoomed in, provinces say who held them', async () => {
    await setProvinces(true)
    let held = 0
    for (let x = 100; x < 1400; x += 130)
      for (let y = 120; y < 860; y += 110) {
        await page.mouse.move(x, y)
        await page.waitForTimeout(120)
        if (/held by/.test((await card()) ?? '')) held++
      }
    assert.ok(held >= 10, `only ${held} spots named their ruler`)
  })
  await check('zoomed in, province names show without covering countries', async () => {
    const provinces = await boxes('.province-label')
    assert.ok(provinces.length >= 10, `only ${provinces.length} province names`)
    const realms = await boxes('.realm-label')
    const hit = provinces.find((p) => realms.some((r) => p[0] < r[2] && p[2] > r[0] && p[1] < r[3] && p[3] > r[1]))
    assert.equal(hit, undefined, 'a province name covers a country name')
  })
  await check('province names are readable on whatever they sit on', async () => {
    const poor = await unreadable('.province-label')
    assert.deepEqual(poor, [], `hard to read: ${poor.join(', ')}`)
  })
  await check('zoomed in, country names are readable', async () => {
    const poor = await unreadable('.realm-label', 4)
    assert.deepEqual(poor, [], `hard to read: ${poor.join(', ')}`)
  })
  // Text against what surrounds its letters inside the label's own box: the halo plus
  // whatever shows through it. Pixels close to the text colour are the letters themselves.
  async function unreadable(selector, least = 4.5) {
    const shot = (await page.screenshot()).toString('base64')
    return page.evaluate(async ([png, selector, least]) => {
      const img = new Image()
      img.src = `data:image/png;base64,${png}`
      await img.decode()
      const canvas = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height })
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      ctx.drawImage(img, 0, 0)
      const scale = img.width / innerWidth
      const lum = ([r, g, b]) => {
        const c = [r, g, b].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 })
        return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
      }
      const contrast = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
      const peek = document.querySelector('.peek')?.getBoundingClientRect()
      const out = []
      for (const e of document.querySelectorAll(selector)) {
        const r = e.getBoundingClientRect()
        if (peek && r.left < peek.right && r.right > peek.left && r.top < peek.bottom && r.bottom > peek.top) continue
        // Hidden under the toolbar or a panel: nothing to read, so nothing to measure.
        if (!document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('.map-host')) continue
        if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) continue
        const text = lum(getComputedStyle(e).fill.match(/\d+/g).map(Number))
        const { data } = ctx.getImageData(Math.round(r.left * scale), Math.round(r.top * scale), Math.round(r.width * scale), Math.round(r.height * scale))
        const around = []
        for (let i = 0; i < data.length; i += 4) {
          const l = lum([data[i], data[i + 1], data[i + 2]])
          if (contrast(l, text) > 1.5) around.push(l)
        }
        around.sort((a, b) => a - b)
        const ratio = contrast(around[around.length >> 1], text)
        if (!(ratio >= least)) out.push(`${e.textContent} ${ratio.toFixed(1)}:1`)
      }
      return out
    }, [shot, selector, least])
  }
  await check('province names are real names with a thin outline', async () => {
    // Deep zoom, where an outline that scales with the map turns into a smudge.
    await page.mouse.move(760, 250)
    for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, -120); await page.waitForTimeout(60) }
    await page.waitForTimeout(1200)
    const labels = await page.locator('.province-label').evaluateAll((els) => els.map((e) => ({
      text: e.textContent,
      outline: parseFloat(getComputedStyle(e).strokeWidth) * e.getScreenCTM().a,
      font: parseFloat(getComputedStyle(e).fontSize) * e.getScreenCTM().a,
    })))
    assert.equal(labels.find((l) => l.text === 'XXX'), undefined, 'a placeholder name is shown')
    const thick = labels.find((l) => l.outline > 3)
    const biggest = Math.max(...labels.map((l) => l.font))
    const huge = labels.find((l) => l.font > 18.5)
    for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, 120); await page.waitForTimeout(60) }
    await page.waitForTimeout(800)
    assert.equal(thick, undefined, `${thick?.text} has a ${thick?.outline.toFixed(1)}px outline`)
    // Big provinces get big names, as in a printed atlas, but never shouting.
    assert.ok(biggest >= 14, `largest province name is only ${biggest.toFixed(1)}px`)
    assert.equal(huge, undefined, `${huge?.text} is ${huge?.font.toFixed(1)}px`)
  })
  await check('turning provinces off hides their names', async () => {
    await setProvinces(false)
    assert.equal(await page.locator('.province-label').count(), 0)
  })
  await check('dragging from a label pans the map', async () => {
    const [x, y] = await centre(page.locator('.realm-label').first())
    const before = await view()
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x - 150, y - 40, { steps: 6 })
    await page.mouse.up()
    await page.waitForTimeout(300)
    assert.notEqual(await view(), before)
  })
  await check('search brings a country into view', async () => {
    const before = await view()
    await page.getByPlaceholder('A place, battle, person or year…').fill('France')
    await page.waitForTimeout(400)
    await page.keyboard.press('Enter')
    await page.waitForTimeout(1000)
    assert.notEqual(await view(), before)
    await closePanel().catch(() => {})
  })
  await check('a battle dot answers hover and click', async () => {
    await page.locator('input[type=range]').fill('1700')
    await page.waitForTimeout(1500)
    const [x, y] = await centre(page.locator('.battle-target').first())
    await page.mouse.move(x, y)
    await page.waitForTimeout(300)
    assert.match((await card()) ?? '', /Battle|Siege/)
    await page.mouse.click(x, y)
    await page.locator('aside.panel.fighting').first().waitFor({ timeout: 3000 })
    await closePanel()
  })
  await check('a breakthrough icon answers hover and click', async () => {
    await page.locator('input[type=range]').fill('1940')
    await page.waitForTimeout(1500)
    const [x, y] = await centre(page.locator('.find.on circle:not(.spot)').first())
    await page.mouse.move(x, y)
    await page.waitForTimeout(300)
    assert.ok(await card(), 'no card on hover')
    await page.mouse.click(x, y)
    await page.locator('aside.panel.found').first().waitFor({ timeout: 3000 })
    await closePanel()
  })
  await check('the timeline plots the centuries and can be clicked and read', async () => {
    const slider = page.locator('input[type=range]')
    const at = async (year) => {
      const plot = await page.locator('.pulse').boundingBox()
      const { min, max } = await slider.evaluate((e) => ({ min: Number(e.min), max: Number(e.max) }))
      return [plot.x + ((year - min + 0.5) / (max - min + 1)) * plot.width, plot.y + plot.height / 2]
    }
    const civil = await at(1863)
    await page.mouse.move(...civil)
    await page.waitForTimeout(150)
    assert.match(await page.locator('.years .tip').innerText(), /1863[\s\S]*209 battles[\s\S]*American Civil War/)
    for (const year of [1500, 1863, 1944]) {
      await page.mouse.click(...(await at(year)))
      assert.equal(await slider.inputValue(), String(year))
      const needle = await page.locator('.pulse .needle').boundingBox()
      assert.ok(Math.abs(needle.x + needle.width / 2 - (await at(year))[0]) < 1, `needle is off at ${year}`)
    }
    await slider.press('ArrowLeft')
    assert.equal(await slider.inputValue(), '1943')
  })
  await check('timeline names never overlap, and it leaves the whole map in view', async () => {
    for (const [width, panel] of [[1440], [1440, true], [1200], [1100], [760], [390]]) {
      await page.setViewportSize({ width, height: 900 })
      if (panel) await page.locator('.wars li').first().click()
      await page.waitForTimeout(400)
      const peaks = (await page.locator('.pulse .peak:visible, .pulse .tick:visible').evaluateAll((els) => els.map((e) => {
        const b = e.getBoundingClientRect()
        return [b.left, b.top, b.right, b.bottom, e.textContent]
      })))
      const hit = peaks.find((a) => peaks.some((b) => a !== b && a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]))
      assert.equal(hit, undefined, `${hit?.[4]} overlaps at ${width}px`)
      if (panel) await closePanel()
      const [map, dock] = [await page.locator('.map-host').boundingBox(), await page.locator('.years').boundingBox()]
      assert.ok(map.y + map.height <= dock.y + 1, `the timeline covers the map at ${width}px`)
      const wars = await page.locator('.wars').boundingBox()
      assert.ok(!wars || wars.y + wars.height <= dock.y, `the wars list is under the timeline at ${width}px`)
    }
    await page.setViewportSize({ width: 1440, height: 900 })
  })
  await check('a phone opens on named countries, with nothing hidden, and answers a tap', async () => {
    const phone = await browser.newContext({ viewport: { width: 390, height: 664 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true })
    const small = await phone.newPage()
    small.on('pageerror', (e) => errors.push(e.message))
    await small.goto(url)
    await small.locator('.realm-label').first().waitFor({ timeout: 8000 })
    const names = await small.locator('.realm-label').count()
    assert.ok(names >= 4, `only ${names} country names`)
    assert.equal(await small.locator('.stamp').isVisible(), false, 'the corner year collides with the search box and names')
    const label = await small.locator('.realm-label').first().boundingBox()
    await small.touchscreen.tap(label.x + label.width / 2, label.y + label.height / 2)
    await small.locator('aside.panel h1').first().waitFor({ timeout: 3000 })
    assert.match(await small.locator('aside.panel').innerText(), /draws no borders here/)
    // A real tap, which fails if anything lies over the button.
    await small.locator('aside.panel .close').first().tap({ timeout: 3000 })
    assert.equal(await small.locator('aside.panel').count(), 0)
    await small.getByPlaceholder('A place, battle, person or year…').tap({ timeout: 3000 })
    await phone.close()
  })
  await check('a shared link has a title, a description and a picture', async () => {
    const meta = (key) => page.locator(`meta[property="${key}"], meta[name="${key}"]`).getAttribute('content', { timeout: 1000 })
    assert.equal(await meta('twitter:card'), 'summary_large_image')
    assert.ok((await meta('og:title')) && (await meta('og:description')))
    const image = await page.request.get(new URL(new URL(await meta('og:image')).pathname, url).href)
    assert.match(image.headers()['content-type'], /^image\/jpeg/)
  })
  await check('a war is told in its recorded voice, not the browser\'s', async () => {
    const theatre = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    await theatre.addInitScript(() => {
      window.heard = []
      const play = HTMLMediaElement.prototype.play
      HTMLMediaElement.prototype.play = function () {
        window.heard.push(this)
        // Whoever runs this shouldn't have to hear it; a muted clip still plays through.
        this.muted = true
        return play.call(this)
      }
      speechSynthesis.speak = () => window.heard.push({ src: 'the browser voice', currentTime: 0 })
    })
    await theatre.goto(url)
    await theatre.waitForSelector('.realm-label', { timeout: 60000 })
    await theatre.locator('.years input[type=range]').fill('1812')
    await theatre.locator('.wars li', { hasText: 'French invasion of Russia' }).first().click()
    await theatre.getByRole('button', { name: 'Play the campaign' }).click()
    await theatre.waitForFunction(() => window.heard.length && (window.heard[0].currentTime > 1 || !window.heard[0].play), null, { timeout: 10000 })
    const [heard, caption] = [await theatre.evaluate(() => window.heard[0].src), await theatre.locator('.caption p').innerText()]
    assert.equal(heard, 'https://yxssrbj.github.io/timeatlas-audio/Q179250/intro.m4a')
    assert.match(caption, /^The French invasion of Russia/)
    assert.ok(await theatre.evaluate(() => window.heard.every((clip) => clip.muted)), 'the check can be heard')
    await theatre.close()
  })
  // Only Vercel sends the headers and the counter, so a local build has neither to check.
  if (new URL(url).hostname.endsWith('.vercel.app')) {
    await check('the page may load only what it needs, pictures included', async () => {
      const headers = (await page.request.get(url)).headers()
      assert.match(headers['content-security-policy'] ?? '', /default-src 'self'/)
      const fresh = await browser.newPage({ viewport: { width: 1440, height: 900 } })
      await fresh.goto(url)
      await fresh.waitForSelector('.realm-label', { timeout: 60000 })
      await fresh.locator('.years input[type=range]').fill('1914')
      await fresh.waitForTimeout(1500)
      const name = await fresh.locator('.realm-label', { hasText: /Russian/i }).first().boundingBox()
      await fresh.mouse.click(name.x + name.width / 2, name.y + name.height / 2)
      await fresh.waitForFunction(() => {
        const pictures = [...document.querySelectorAll('aside.panel img')]
        return pictures.length && pictures.every((p) => p.naturalWidth)
      }, null, { timeout: 20000 })
      await fresh.close()
    })
    await check('visits are counted', async () => {
      const src = await page.locator('script[src*="/_vercel/insights/"]').getAttribute('src', { timeout: 1000 })
      const script = await page.request.get(new URL(src, url).href)
      assert.equal(script.status(), 200)
      assert.match(script.headers()['content-type'], /javascript/)
    })
  }
  await check('no page errors', async () => assert.deepEqual(errors, []))
} finally {
  await browser.close()
}
console.log(results.join('\n'))
if (results.some((r) => r.startsWith('FAIL'))) process.exit(1)
