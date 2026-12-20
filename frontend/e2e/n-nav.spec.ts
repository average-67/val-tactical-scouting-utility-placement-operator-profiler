import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { APP } from './app'
import { VIEWPORTS, open } from './helpers'

const team = APP.team
const pages = [
  'operator',
  'utility',
  'spots',
  'players',
  'habits',
  'overview',
  'veto',
  'counters',
  'matchup',
  'report',
]
const teamsApi = (u: URL) => u.pathname === '/api/teams'
const changeLink = (page: Page) =>
  page.locator('aside a[href^="/teams?"], aside a[href="/teams"]').first()

const pickSentinels = async (page: Page) => {
  await page.getByRole('searchbox', { name: 'Search teams' }).fill('Sentinels')
  await page
    .getByRole('main')
    .getByRole('listitem')
    .getByRole('button', { name: /Sentinels/ })
    .first()
    .click()
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
})

test('the canonical address of a team page keeps the team in the path', async ({ page }) => {
  await open(page, `/teams/${team}/habits?window=all`)
  await expect(page).toHaveURL(
    (u) => u.pathname === `/teams/${team}/habits` && !u.searchParams.has('team'),
  )
  await expect(page.locator('h1').first()).toHaveText('Habits')
})

for (const name of pages) {
  test(`the old link /${name === 'utility' ? 'maps/utility' : name}?team= redirects with its filters and without team`, async ({
    page,
  }) => {
    const old = name === 'utility' ? '/maps/utility' : `/${name}`
    await page.goto('/about')
    await page.goto(`${old}?team=${team}&window=all&side=attacker`)
    await expect(page).toHaveURL(
      (u) =>
        u.pathname === `/teams/${team}/${name}` &&
        !u.searchParams.has('team') &&
        u.searchParams.get('window') === 'all',
    )
    await page.goBack()
    await expect(page).toHaveURL((u) => u.pathname === '/about')
  })
}

test('the old link / with a team opens that team and keeps its filters', async ({ page }) => {
  await page.goto(`/?team=${team}&window=all`)
  await expect(page).toHaveURL(
    (u) =>
      u.pathname === `/teams/${team}` &&
      u.searchParams.get('window') === 'all' &&
      !u.searchParams.has('team'),
  )
})

test('the old link /method reaches Accuracy with no team', async ({ page }) => {
  await page.goto('/method')
  await expect(page).toHaveURL((u) => u.pathname === '/accuracy')
  await expect(page.locator('h1').first()).toBeVisible()
})

test('with no team and none saved, / opens the team list', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveURL((u) => u.pathname === '/teams')
})

test('with a saved team, / opens the team list and an old page link opens that team', async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem('team', 'sentinels'))
  await page.goto('/')
  await expect(page).toHaveURL((u) => u.pathname === '/teams')
  await page.goto('/operator?window=all')
  await expect(page).toHaveURL(
    (u) => u.pathname === '/teams/sentinels/operator' && u.searchParams.get('window') === 'all',
  )
})

test('an old page link with no team lands on the list and the pick lands on that page with its filters', async ({
  page,
}) => {
  await page.goto('/operator?window=all&side=attacker')
  await expect(page).toHaveURL(
    (u) =>
      u.pathname === '/teams' &&
      u.searchParams.get('from') === '/operator' &&
      u.searchParams.get('window') === 'all',
  )
  await pickSentinels(page)
  await expect(page).toHaveURL(
    (u) =>
      u.pathname === '/teams/sentinels/operator' &&
      u.searchParams.get('window') === 'all' &&
      u.searchParams.get('side') === 'attacker',
  )
})

test('Accuracy and About open with no team in the path', async ({ page }) => {
  for (const path of ['/accuracy', '/about']) {
    await open(page, path)
    await expect(page).toHaveURL((u) => u.pathname === path)
  }
})

test('the last team is saved once its page has opened', async ({ page }) => {
  await open(page, '/teams/sentinels')
  expect(await page.evaluate(() => localStorage.getItem('team'))).toBe('sentinels')
})

test('an unknown team shows "Team not found", saves nothing and offers the team list', async ({
  page,
}) => {
  await page.goto('/teams/no-such-team/operator')
  await expect(page.getByRole('heading', { name: 'Team not found' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'API not reachable' })).toHaveCount(0)
  expect(await page.evaluate(() => localStorage.getItem('team'))).toBeNull()
  await page.getByRole('main').getByRole('link', { name: 'Choose team' }).click()
  await expect(page).toHaveURL((u) => u.pathname === '/teams')
})

test('a team list that answers 429 shows the API banner, never "Team not found", and recovers on retry', async ({
  page,
}) => {
  let limited = true
  await page.route(teamsApi, (r) =>
    limited
      ? r.fulfill({
          status: 429,
          contentType: 'application/json',
          body: JSON.stringify({ code: 'rate_limited', params: {} }),
        })
      : r.fallback(),
  )
  await page.goto(`/teams/${team}/operator`)
  await expect(page.getByRole('heading', { name: 'API not reachable' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Team not found' })).toHaveCount(0)
  limited = false
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.locator('h1').first()).toHaveText('Operator')
  await expect(page.getByRole('heading', { name: 'API not reachable' })).toHaveCount(0)
})

test('a cached 429 list is asked again when a team page opens', async ({ page }) => {
  let limited = true
  await page.addInitScript(() => localStorage.setItem('team', 'sentinels'))
  await page.route(teamsApi, (r) =>
    limited
      ? r.fulfill({
          status: 429,
          contentType: 'application/json',
          body: JSON.stringify({ code: 'rate_limited', params: {} }),
        })
      : r.fallback(),
  )
  await open(page, '/about')
  limited = false
  await page.locator('aside').getByRole('link', { name: 'Roundbook' }).click()
  await expect(page).toHaveURL((u) => u.pathname === '/teams/sentinels')
  await expect(page.locator('h1').first()).toHaveText(/^Scouting /)
})

test('a team list that fails on the network shows the API banner and recovers on retry', async ({
  page,
}) => {
  let down = true
  await page.route(teamsApi, (r) => (down ? r.abort() : r.fallback()))
  await page.goto(`/teams/${team}/spots`)
  await expect(page.getByRole('heading', { name: 'API not reachable' })).toBeVisible({
    timeout: 20_000,
  })
  await expect(page.getByRole('heading', { name: 'Team not found' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(1)
  down = false
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.locator('h1').first()).toHaveText('Spots')
  await expect(page.getByRole('heading', { name: 'API not reachable' })).toHaveCount(0)
})

test('back and forward move between team pages', async ({ page }) => {
  await open(page, `/teams/${team}?window=all`)
  await page.locator('aside nav').getByRole('link', { name: 'Players', exact: true }).click()
  await expect(page).toHaveURL((u) => u.pathname === `/teams/${team}/players`)
  await page.goBack()
  await expect(page).toHaveURL((u) => u.pathname === `/teams/${team}`)
  await expect(page.locator('h1').first()).toHaveText(/^Scouting /)
  await page.goForward()
  await expect(page).toHaveURL((u) => u.pathname === `/teams/${team}/players`)
  await expect(page.locator('h1').first()).toHaveText('Players')
})

test('a report draft saved under the key of today is found through the old link', async ({
  page,
}) => {
  const draft = {
    cover: [],
    later: [],
    hidden: [],
    off: {},
    own: {},
    text: { 'cover/title': 'Draft saved before the move' },
  }
  await page.addInitScript(
    ([key, value]) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, value)
    },
    [`report-draft:val:${team}:${APP.opponent}:all`, JSON.stringify(draft)],
  )
  await page.goto(`/report?team=${team}&opponent=${APP.opponent}&window=all`)
  await expect(page).toHaveURL((u) => u.pathname === `/teams/${team}/report`)
  await expect(page.getByText('Draft saved before the move').first()).toBeVisible({
    timeout: 20_000,
  })
})

for (const name of ['start', ...pages]) {
  test(`changing team on ${name} keeps the page and window and drops the filters of the old team`, async ({
    page,
  }) => {
    const here = name === 'start' ? `/teams/${team}` : `/teams/${team}/${name}`
    await open(
      page,
      `${here}?window=all&map=lotus&side=attacker&player=OXY&agent=jett&ability=x&against=${APP.opponent}&vs=fnatic`,
    )
    await changeLink(page).click()
    await expect(page).toHaveURL((u) => u.pathname === '/teams')
    await pickSentinels(page)
    await expect(page).toHaveURL((u) => u.pathname === here.replace(team, 'sentinels'))
    expect([...new URL(page.url()).searchParams.keys()]).toEqual(['window'])
  })
}

test('Start links keep the map and the opponent of the page they leave', async ({ page }) => {
  await open(page, `/teams/${team}?window=all&map=bind&vs=${APP.opponent}`)
  const hrefs = await page
    .locator('main a.lift')
    .evaluateAll((a) => a.map((x) => (x as HTMLAnchorElement).href))
  expect(
    hrefs.some((h) => /\/spots\?/.test(h) && new URL(h).searchParams.get('map') === 'bind'),
  ).toBe(true)
  expect(
    hrefs.some((h) => /\/matchup\?/.test(h) && new URL(h).searchParams.get('vs') === APP.opponent),
  ).toBe(true)
})
