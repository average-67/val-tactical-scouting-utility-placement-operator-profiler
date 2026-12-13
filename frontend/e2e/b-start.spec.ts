import { expect, test } from './fixtures'
import { APP } from './app'
import { VIEWPORTS, open } from './helpers'

const team = APP.team

test.beforeEach(async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[1])
})

test('Start says nothing about "no finding" while the Operator timing is still loading', async ({ page }) => {
  let release = () => {}
  const held = new Promise<void>((r) => (release = r))
  await page.route(/\/api\/teams\/[^/]+\/operator\/timing/, async (route) => {
    await held
    await route.fallback()
  })
  await page.goto(`/?team=${team}`)
  await page.locator('h1').first().waitFor()
  await expect(page.locator('main [data-attn=sure-card]')).toHaveCount(0)
  await page.waitForTimeout(1500)
  await expect(page.locator('main').getByRole('status', { name: 'Loading' }).first()).toBeVisible()
  await expect(page.locator('main [data-attn=not-enough]').getByText("What we're sure of")).toHaveCount(0)
  release()
  await expect(page.locator('main [data-attn=sure-card]').first()).toBeVisible()
})
