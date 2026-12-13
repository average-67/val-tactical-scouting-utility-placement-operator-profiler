import { expect, test } from './fixtures'
import { APP } from './app'
import { open } from './helpers'

test('pressed keys show at the bottom right as named caps, then go', async ({ page }) => {
  await open(page, `/?team=${APP.team}`)
  const cast = page.locator('[data-keycast]')
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('k')
  await expect(cast.getByText('↑', { exact: true })).toBeVisible()
  await expect(cast.getByText('k', { exact: true })).toBeVisible()
  await expect(cast.locator('> div')).toHaveCount(0, { timeout: 5000 })
})
