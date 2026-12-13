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

test('Start says which maps its Maps won and Rounds won leave out when the privacy floor hides some', async ({ page }) => {
  await page.route(/\/api\/teams\/[^/]+\/overview/, async (route) => {
    const res = await route.fetch()
    const body = await res.json()
    const first = body.maps[0]
    first.maps = { ...first.maps, x: 0, n: 0, hidden: true }
    first.rounds = { ...first.rounds, x: 0, n: 0, hidden: true }
    await route.fulfill({ response: res, json: body })
  })
  await open(page, `/?team=${team}`)
  const main = page.locator('main')
  await expect(main.getByText('Maps won, published maps')).toHaveCount(2)
  await expect(main.getByText('Rounds won, published maps')).toBeVisible()
  await expect(main.getByText(/Leaves out Lotus \(13 of 41 maps\)/).first()).toBeVisible()
  await expect(page.locator('main a.lift').filter({ hasText: /^Maps and buys/ })).toContainText('Leaves out Lotus')
})
