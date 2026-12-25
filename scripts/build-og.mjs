// Draws public/og.jpg, the picture X and others show with a link, from the running app.
// Usage: node scripts/build-og.mjs [url]   (expects `npm run preview` up, and playwright)
import { webkit } from 'playwright'
import { fileURLToPath } from 'node:url'

const browser = await webkit.launch()
try {
  // Twice the size and scaled down by viewers: small type stays sharp.
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2 })
  await page.goto(process.argv[2] ?? 'http://localhost:4173/')
  await page.locator('.realm-label').first().waitFor({ timeout: 30000 })
  await page.locator('input[type=range]').fill('1914')
  await page.getByRole('button', { name: 'Breakthroughs' }).click()
  await page.addStyleTag({
    content: `.search, .wars, .stamp, .years .toggles, .years button, .years .read { display: none !important }
      :root { --dock: 8.6rem !important }
      .app::after { content: ''; position: absolute; z-index: 8; inset: 0 0 8.6rem; pointer-events: none; background: radial-gradient(60% 75% at 12% 88%, #080c1cd9, #080c1c00) }
      .og { position: absolute; z-index: 9; left: 44px; bottom: 186px; color: var(--ink); font-family: var(--serif); text-shadow: 0 2px 14px #000c, 0 0 4px #000a }
      .og b { display: block; font-size: 84px; line-height: 1; font-weight: 600 }
      .og span { display: block; margin-top: 12px; font-size: 32px }`,
  })
  await page.evaluate(() => {
    const og = document.createElement('div')
    og.className = 'og'
    og.innerHTML = '<b>TimeAtlas</b><span>Five centuries of borders, wars and ideas</span>'
    document.querySelector('.app').append(og)
  })
  await page.waitForTimeout(2500)
  await page.screenshot({ path: fileURLToPath(new URL('../public/og.jpg', import.meta.url)), type: 'jpeg', quality: 82 })
} finally {
  await browser.close()
}
