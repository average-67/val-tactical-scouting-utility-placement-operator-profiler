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

test('Start leads with 0 to 3 tested findings, each with its x/n sample, the held line and a link to the page behind it', async ({ page }) => {
  await open(page, `/?${q}`)
  const cards = page.locator('main [data-attn=sure-card]')
  const n = await cards.count()
  expect(n).toBeLessThanOrEqual(3)
  for (const card of await cards.all()) {
    await expect(card).toContainText(/\d+% \d+\/\d+ (games|rounds|maps)/)
    await expect(card).toContainText(/(\d+\/\d+ times in \d{4}|Tested on [\d,]+ maps of \d+ teams)/)
    await expect(card.getByRole('link')).toHaveCount(1)
  }
})

test('Start opens on all games, asks who you prepare for and keeps the other pages on their own default', async ({ page }) => {
  await open(page, `/?team=${APP.team}`)
  await expect(page.locator('h1').first()).toHaveText(/^Scouting /)
  await expect(page.getByRole('group', { name: 'Recent games' }).getByRole('button', { name: 'All games' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Change team' }).click()
  await expect(page.getByRole('dialog', { name: 'Who are you preparing for?' })).toBeVisible()
  await page.keyboard.press('Escape')
  await page.locator('aside nav').getByRole('link', { name: 'Players', exact: true }).click()
  await expect(page).toHaveURL((u) => u.pathname === '/players' && !u.searchParams.has('window'))
})

test('Start lists a block with no data under "Not enough data yet", collapsed and last, with its reason', async ({ page }) => {
  await page.route(/\/api\/teams\/[^/]+\/players/, (r) => r.fulfill({ status: 404, json: { code: 'no_games_in_window', params: { team: APP.team, window: 'all' } } }))
  await open(page, `/?team=${APP.team}`)
  const gaps = page.locator('main [data-attn=not-enough]')
  await expect(gaps).toBeVisible()
  await expect(gaps).not.toHaveAttribute('open')
  await expect(gaps.locator('summary')).toHaveText(/^Not enough data yet \(\d+\)$/)
  await gaps.locator('summary').click()
  await expect(gaps).toContainText('Players')
  await expect(page.locator('main a.lift').filter({ hasText: /^Players/ })).toHaveCount(0)
  expect(await gaps.evaluate((el) => el.nextElementSibling === null)).toBe(true)
  await expect(page.locator('main')).not.toContainText('Nothing to show for this window')
})

test('the side navigation has no Summary and the shared pages carry the same name and address in both apps', async ({ page }) => {
  await open(page, `/?${q}`)
  const nav = page.locator('aside nav')
  await expect(nav.getByRole('link', { name: 'Summary' })).toHaveCount(0)
  for (const [label, path] of [['Start', '/'], ['Players', '/players'], ['Head to head', '/matchup'], ['Match report', '/report'], ['Accuracy', '/accuracy'], ['About', '/about']]) {
    await expect(nav.getByRole('link', { name: label, exact: true })).toHaveAttribute('href', new RegExp(`^${path}(\\?|$)`))
  }
})
