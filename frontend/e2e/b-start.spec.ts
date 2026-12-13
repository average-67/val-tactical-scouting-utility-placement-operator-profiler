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

test('the utility answer names the rounds its rate counts and gives the after 20 s rate its own range', async ({ page }) => {
  await page.route(/\/api\/teams\/[^/]+\/spots/, async (route) => {
    const res = await route.fetch()
    const body = await res.json()
    for (const s of body.spots) s.early = { ...s.early, x: 10, n: 40, low: 0.15, high: 0.38, hidden: false, thin: false }
    await route.fulfill({ response: res, json: body })
  })
  await open(page, `/?team=${team}`)
  const answer = page.locator('[data-attn=utility-answer]')
  await expect(answer.locator('p').first()).toContainText(/% of their [A-Za-z]+ rounds on [A-Za-z ]+, on (attack|defence)\./)
  await expect(answer.locator('li').filter({ hasText: 'Cast before 20 s' }).locator('[title^="Likely"]')).toHaveAttribute('title', 'Likely between 15% and 38%')
  await expect(answer.locator('li').filter({ hasText: 'Cast after 20 s' }).locator('[title^="Likely"]')).toHaveAttribute('title', 'Likely between 62% and 85%')
})

test('the Operator timing answer says it counts defence rounds of the team, not one player on both sides', async ({ page }) => {
  await open(page, `/?team=${team}`)
  const answer = page.locator('[data-attn=operator-answer]')
  await expect(answer.locator('p').first()).toContainText(/Operator holders hold forward in \d+% of their defence rounds between 0 and 20 s/)
  await expect(answer.locator('p').first()).not.toContainText(/Operator player/)
  await expect(answer).not.toContainText('both sides')
})

test('a failed utility request says it could not load instead of saying no spot repeats', async ({ page }) => {
  await page.route(/\/api\/teams\/[^/]+\/spots/, (route) => route.fulfill({ status: 500, json: { code: 'internal', params: {} } }))
  await open(page, `/?team=${team}`)
  const gaps = page.locator('main [data-attn=not-enough]')
  await gaps.locator('summary').click()
  await expect(gaps).toContainText(/Where their utility goes/)
  await expect(gaps).toContainText(/could not load/i)
  await expect(gaps).not.toContainText(/No spot repeats/)
})

test('a Start card link keeps the map the card was built on', async ({ page }) => {
  await open(page, `/?team=${team}`)
  const link = page.locator('main [data-attn=sure-card]').filter({ hasText: /Operator/ }).getByRole('link')
  await expect(link).toHaveAttribute('href', /[?&]map=[a-z]+/)
})
