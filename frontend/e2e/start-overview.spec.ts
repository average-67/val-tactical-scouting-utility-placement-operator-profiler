import { expect, test } from './fixtures'
import { APP } from './app'
import { VIEWPORTS, open } from './helpers'

/** Shared by both apps: byte-identical. Start is the one overview; the same concept has the same name and address in both apps. */

const q = `team=${APP.team}&opponent=${APP.opponent}`

test.beforeEach(async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
})

for (const [from, to] of APP.redirects) {
  test(`the old address ${from} redirects to ${to} and keeps the search`, async ({ page }) => {
    await page.goto(`${from}?${q}&window=all`)
    await expect(page).toHaveURL((u) => u.pathname === to && u.searchParams.get('team') === APP.team && u.searchParams.get('opponent') === APP.opponent && u.searchParams.get('window') === 'all')
    await expect(page.locator('h1').first()).toBeVisible()
  })
}

test('Start shows the key calls, each with its x/n sample and a link to the page that proves it', async ({ page }) => {
  await open(page, `/?${q}`)
  const calls = page.locator('main [data-attn=verdict]')
  await expect(calls).toBeVisible()
  const items = calls.locator('li')
  expect(await items.count()).toBeGreaterThanOrEqual(2)
  for (const li of await items.all()) {
    await expect(li).toContainText(/\d+\/\d+ (games|rounds)|too few for a verdict/)
    await expect(li.getByRole('link')).toHaveCount(1)
  }
})

test('the side navigation has no Summary and the shared pages carry the same name and address in both apps', async ({ page }) => {
  await open(page, `/?${q}`)
  const nav = page.locator('aside nav')
  await expect(nav.getByRole('link', { name: 'Summary' })).toHaveCount(0)
  for (const [label, path] of [['Start', '/'], ['Players', '/players'], ['Head to head', '/matchup'], ['Match report', '/report'], ['Accuracy', '/accuracy'], ['About', '/about']]) {
    await expect(nav.getByRole('link', { name: label, exact: true })).toHaveAttribute('href', new RegExp(`^${path}(\\?|$)`))
  }
})
