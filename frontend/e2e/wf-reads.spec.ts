import { expect, test } from './fixtures'
import { APP } from './app'
import { VIEWPORTS, open } from './helpers'

test('Habits leads with flags that carry x/n', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `/teams/${APP.team}/habits`)
  const block = page
    .getByRole('heading', { name: 'Plan against these first' })
    .locator('xpath=ancestor::section')
  await expect(block).toBeVisible()
  await expect(block.getByText(/\d+\/\d+/).first()).toBeVisible()
})

test('Spots with a map shows the site read', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `/teams/${APP.team}/spots?map=haven`)
  const block = page
    .getByRole('heading', { name: /Where do their attackers stand/ })
    .locator('xpath=ancestor::section')
  await expect(block).toBeVisible()
  await expect(block.getByText(/By 20 s/)).toBeVisible()
  await expect(block.getByText(/\d+\/\d+/).first()).toBeVisible()
})
