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
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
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

  await check('hovering a country names it', async () => {
    await page.mouse.move(760, 300)
    await page.waitForTimeout(300)
    assert.match((await card()) ?? '', /Ottoman Empire/)
  })
  await check('clicking a country opens its panel', async () => {
    await page.mouse.click(760, 300)
    await page.locator('aside.panel').first().waitFor({ timeout: 3000 })
    await closePanel()
  })
  await check('hovering the sea shows no country', async () => {
    await page.mouse.move(400, 450)
    await page.waitForTimeout(300)
    assert.equal(await card(), null)
  })
  await check('the wheel zooms the map', async () => {
    const before = await view()
    await page.mouse.move(760, 300)
    for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, -120); await page.waitForTimeout(60) }
    await page.waitForTimeout(400)
    assert.notEqual(await view(), before)
  })
  await check('zoomed in, provinces say who held them', async () => {
    const button = page.getByRole('button', { name: 'Provinces' })
    if ((await button.getAttribute('aria-pressed')) !== 'true') await button.click()
    await page.waitForResponse(/provinces\.json/, { timeout: 30000 }).catch(() => {})
    await page.waitForTimeout(1500)
    let held = 0
    for (let x = 100; x < 1400; x += 130)
      for (let y = 120; y < 860; y += 110) {
        await page.mouse.move(x, y)
        await page.waitForTimeout(120)
        if (/held by/.test((await card()) ?? '')) held++
      }
    assert.ok(held >= 10, `only ${held} spots named their ruler`)
    await button.click()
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
  await check('no page errors', async () => assert.deepEqual(errors, []))
} finally {
  await browser.close()
}
console.log(results.join('\n'))
if (results.some((r) => r.startsWith('FAIL'))) process.exit(1)
