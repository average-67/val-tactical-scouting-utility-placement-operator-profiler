import { expect, test } from './fixtures'
import { APP } from './app'
import { VIEWPORTS, open, watch } from './helpers'

for (const viewport of VIEWPORTS) {
  test(`round results by buy renders x/n cells at ${viewport.name}`, async ({ page }) => {
    const errors = watch(page)
    await page.setViewportSize(viewport)
    await open(page, `/teams/${APP.team}/overview?window=all`)
    const block = page.locator('section', {
      has: page.getByRole('heading', { name: 'Round results by buy' }),
    })
    await expect(block).toBeVisible()
    for (const title of ['On eco', 'On half buy', 'On full buy']) {
      await expect(block.getByRole('heading', { name: title })).toBeVisible()
    }
    await expect(block.getByText(/credits/).first()).toBeAttached()
    await expect(block.getByText('vs. full').first()).toBeAttached()
    const cells = block.locator('tbody td')
    await expect(cells).toHaveCount(24)
    const texts = await cells.allInnerTexts()
    for (const text of texts) expect(text.trim()).toMatch(/^(\d+\/\d+|–)$/)
    expect(texts.some((t) => /^\d+\/\d+$/.test(t.trim()))).toBe(true)
    await expect(block.getByText(/Overtime rounds are left out/)).toBeAttached()
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(wide).toBeLessThanOrEqual(0)
    expect(errors).toEqual([])
  })
}
