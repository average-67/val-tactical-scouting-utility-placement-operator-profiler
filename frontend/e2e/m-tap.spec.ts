import { expect, test } from './fixtures'
import { APP } from './app'

test.use({ viewport: { width: 375, height: 812 } })

const tall = async (locator: import('@playwright/test').Locator) => {
  const count = await locator.count()
  expect(count).toBeGreaterThan(0)
  for (let i = 0; i < count; i++)
    expect((await locator.nth(i).boundingBox())!.height).toBeGreaterThanOrEqual(44)
}

test('the not-found buttons are 44 px tall', async ({ page }) => {
  await page.goto('/teams/no-such-team/nope')
  await page.getByRole('heading', { name: 'Page not found' }).waitFor()
  await tall(page.locator('main a.rounded-md, main button.rounded-md'))
})

test('the error notice buttons are 44 px tall', async ({ page }) => {
  await page.goto(`/teams/${APP.team}/veto?window=no-such-window`)
  const alert = page.getByRole('alert')
  await alert.waitFor()
  await tall(alert.locator('button, a'))
})

test('the Start links are 44 px tall', async ({ page }) => {
  await page.goto(`/teams/${APP.team}`)
  await page.getByRole('link', { name: 'How we test them' }).waitFor()
  await tall(page.getByRole('link', { name: 'How we test them' }))
  await tall(page.locator('[data-attn="sure-card"] a'))
})
