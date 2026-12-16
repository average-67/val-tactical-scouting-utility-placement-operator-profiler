import { expect, test } from './fixtures'
import { APP } from './app'
import { VIEWPORTS, open, watch } from './helpers'

const team = APP.team
const vs = APP.opponent

for (const viewport of VIEWPORTS) {
  test.describe(viewport.name, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize(viewport)
    })

    test('overview lists the series and its map filter narrows them', async ({ page }) => {
      const errors = watch(page)
      await open(page, `/teams/${team}/overview?window=all`)
      const history = page.locator('section', {
        has: page.getByRole('heading', { name: 'Recent matches' }),
      })
      const rows = history.locator('li[class*="border-t"]')
      await expect(rows.first()).toBeVisible()
      await expect(rows).toHaveCount(5)
      await history.getByRole('button', { name: /^Show all matches \(\d+\)$/ }).click()
      expect(await rows.count()).toBeGreaterThan(5)
      await history.getByRole('button', { name: 'Show fewer' }).click()
      await expect(rows).toHaveCount(5)
      await rows.first().getByRole('button').click()
      await expect(history.getByText(/\d+\/\d+ rounds/).first()).toBeVisible()
      const before = await rows.count()
      await history.getByRole('button', { name: /^Map:/ }).click()
      await page.getByRole('listbox', { name: 'Map' }).getByRole('option').nth(1).click()
      await expect(history.getByRole('button', { name: 'Clear' })).toBeVisible()
      await expect.poll(() => rows.count()).toBeLessThanOrEqual(before)
      expect(errors).toEqual([])
    })

    test('matchup with a team states the chance and lists the meetings', async ({ page }) => {
      const errors = watch(page)
      await open(page, `/teams/${team}/matchup?window=all&vs=${vs}`)
      await expect(page.getByRole('heading', { name: 'Chance on one map' })).toBeVisible()
      await expect(page.getByText(/would win about \d+% of maps/)).toBeVisible()
      await expect(page.getByText(/\d+\/\d+ maps/).first()).toBeVisible()
      await expect(page.getByRole('heading', { name: 'Past meetings' })).toBeVisible()
      expect(errors.filter((e) => !e.includes('same key'))).toEqual([])
    })
  })
}
