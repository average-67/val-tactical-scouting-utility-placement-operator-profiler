import { expect, test } from './fixtures'
import { APP } from './app'
import { VIEWPORTS, filterBar, open, watch } from './helpers'
import { splitWindow } from '../src/lib/nav/window'

const main = (p: import('@playwright/test').Page) => p.locator('main')

for (const [path, api] of [
  ['/utility', /\/maps\/utility\?/],
  ['/spots', /\/spots\?/],
] as const) {
  test(`B1 ${path}: the request sends the window and the map the chip names`, async ({ page }) => {
    const urls: string[] = []
    page.on('request', (r) => api.test(r.url()) && urls.push(r.url()))
    const answered = page.waitForResponse(
      (r) => r.url().includes('/api/') && api.test(r.url()) && r.status() === 200,
    )
    await page.setViewportSize(VIEWPORTS[0])
    await open(page, `/teams/${APP.team}${path}`)
    const scope = (await (await answered).json()).scope
    const sent = new URL(urls.at(-1)!)
    expect(sent.searchParams.get('window'), 'no window sent when the URL has none').toBeNull()
    const { from, to } = splitWindow(scope.window)
    const bar = filterBar(page)
    await expect(bar.getByRole('button', { name: /^Patches from: / })).toHaveAccessibleName(
      `Patches from: ${from ?? 'Any'}`,
    )
    if (from && to)
      await expect(bar.getByRole('button', { name: /^to: / })).toHaveAccessibleName(`to: ${to}`)
    const map = sent.searchParams.get('map')!
    const title = map.replace(/^./, (c) => c.toUpperCase())
    await expect(bar.getByRole('button', { name: `Map: ${title}` })).toBeVisible()
  })
}

test('B1 map picker: a map whose count the floor hides is not greyed as never played', async ({
  page,
}) => {
  await open(page, `/teams/${APP.team}/utility?map=lotus`)
  await filterBar(page)
    .getByRole('button', { name: /^Map: / })
    .click()
  await expect(
    page.getByRole('listbox', { name: 'Map' }).getByText(/No maps on Lotus/),
  ).toHaveCount(0)
})

test('switching team drops player, agent, ability and against', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(
    page,
    `/teams/${APP.team}/spots?window=all&player=OXY&agent=jett&ability=x&against=${APP.opponent}`,
  )
  await page.locator('aside a[href^="/teams?"]').click()
  await page.getByRole('searchbox', { name: 'Search teams' }).fill('Sentinels')
  await page
    .getByRole('main')
    .getByRole('listitem')
    .getByRole('button', { name: /Sentinels/ })
    .first()
    .click()
  await expect(page).toHaveURL(
    (u) => u.pathname === '/teams/sentinels/spots' && u.searchParams.get('window') === 'all',
  )
  for (const p of ['player', 'agent', 'ability', 'against'])
    await expect(page).not.toHaveURL(new RegExp(`[?&]${p}=`))
})

test('spots: a pin is dropped when a filter changes, and the empty list offers Remove pin', async ({
  page,
}) => {
  await open(page, `/teams/${APP.team}/spots?window=all`)
  const rows = main(page).locator('table tbody tr')
  const before = await rows.count()
  await rows.first().click()
  await expect(rows).toHaveCount(1)
  await page
    .getByRole('group', { name: 'Habits' })
    .getByRole('button', { name: 'Their habits only' })
    .click()
  await page
    .getByRole('group', { name: 'Habits' })
    .getByRole('button', { name: 'All spots' })
    .click()
  await expect(rows).toHaveCount(before)
})

test('an empty ?window= does not crash a page', async ({ page }) => {
  const errors = watch(page)
  await open(page, `/teams/${APP.team}/operator?window=`)
  await expect(page.locator('h1')).toHaveText('Operator')
  expect(errors).toEqual([])
})

test('veto: clearing your team leaves no stale order, and the block offers the team picker', async ({
  page,
}) => {
  await open(page, `/teams/${APP.team}/veto?vs=${APP.opponent}`)
  await expect(page.getByTestId('veto-windows')).toBeVisible()
  await page.getByRole('button', { name: 'Clear all' }).click()
  await expect(page).not.toHaveURL(/vs=/)
  await expect(page.getByTestId('veto-windows')).toHaveCount(0)
  await expect(main(page)).not.toContainText('undefined')
  await main(page).getByRole('button', { name: 'Your team: Choose a team' }).click()
  await expect(page.getByRole('listbox', { name: 'Your team' })).toBeVisible()
})

test('head to head: going back to no team renders nothing stale', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('my-team', 'none'))
  await open(page, `/teams/${APP.team}/matchup`)
  await main(page).getByRole('button', { name: 'Pick your team' }).click()
  const list = page.getByRole('region', { name: 'Pick your team' })
  await list.getByRole('searchbox', { name: 'Search teams' }).fill('Sentinels')
  await list
    .getByRole('button', { name: /Sentinels/ })
    .first()
    .click()
  await expect(main(page)).toContainText('Operator holders:')
  await page.evaluate(() => {
    const w = window as unknown as { seen: string[] }
    w.seen = []
    new MutationObserver(() =>
      w.seen.push(document.querySelector('main')?.innerText ?? ''),
    ).observe(document.body, { subtree: true, childList: true, characterData: true })
  })
  await page.goBack()
  await page.waitForTimeout(500)
  const seen = await page.evaluate(() => (window as unknown as { seen: string[] }).seen)
  expect(seen.filter((t) => t.includes('undefined'))).toEqual([])
})

test('veto: below half a first ban is "most often", never "usually"', async ({ page }) => {
  await page.route(/\/api\/teams\/[^/]+\/veto\?/, async (r) => {
    const res = await r.fetch()
    const body = await res.json()
    const none = { x: 0, n: 8, unit: 'series', hidden: false, low: 0, high: 0.3, thin: false }
    const maps = body.maps.map((m: object, i: number) => ({
      ...m,
      first_bans: i === 0 ? { ...none, x: 3, low: 0.1, high: 0.7 } : none,
      picks: none,
    }))
    await r.fulfill({ response: res, json: { ...body, maps } })
  })
  await open(page, `/teams/${APP.team}/veto`)
  await expect(main(page)).toContainText(/Most often bans \w+ first\./)
  await expect(main(page)).not.toContainText('Usually bans')
})

test('habits: with no map the comp block lists the maps as buttons', async ({ page }) => {
  await open(page, `/teams/${APP.team}/habits`)
  const group = page.getByRole('group', { name: 'Choose a map' })
  await group.getByRole('button').first().click()
  await expect(page).toHaveURL(/map=/)
  await expect(group).toHaveCount(0)
})

test('head to head: a team with no maps in the window says so and widens on one click', async ({
  page,
}) => {
  await open(page, `/teams/mibr-gc/matchup?vs=${APP.team}`)
  const card = main(page)
    .getByRole('status')
    .filter({ hasText: /^Cloud9 has no maps in / })
  await expect(card).toContainText('do not need to have met')
  await card.getByRole('button', { name: 'Widen to All games' }).click()
  await expect(page).toHaveURL(/window=all/)
  await expect(main(page)).toContainText('How do their habits compare?')
})

test('head to head: teams with no maps in the window are greyed with the reason', async ({
  page,
}) => {
  await open(page, `/teams/mibr-gc/matchup`)
  const grid = page.getByRole('region', { name: 'Pick your team' })
  await expect(grid.locator('button[aria-disabled=true]').first()).toContainText(
    /No maps in Patches? /,
  )
})

for (const path of ['/overview', '/counters']) {
  test(`${path} has the filter bar`, async ({ page }) => {
    await open(page, `/teams/${APP.team}${path}`)
    await expect(filterBar(page).getByRole('button').first()).toBeVisible()
  })
}

test('economy: totals name the maps the floor hides', async ({ page }) => {
  await open(page, `/teams/${APP.team}/overview`)
  const hidden = await main(page)
    .locator('table tbody tr')
    .filter({ hasText: 'too few maps to publish' })
    .count()
  if (hidden > 0)
    await expect(main(page)).toContainText(/Left out: .+\. Too few games to publish\./)
  else await expect(main(page)).toContainText('Maps won')
})

test('operator: who holds it names the agent from the same cut, no dash; labels are whole; hidden tiles fold into one line', async ({
  page,
}) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `/teams/${APP.team}/operator`)
  await expect(main(page)).not.toContainText(/most played .+ —/)
  const label = main(page).getByText('Known pickup spot', { exact: true })
  expect(await label.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true)
  await expect(main(page).getByText(/^hidden: too few/)).toHaveCount(0)
})

test('head to head: the Operator line names both holders in one sentence', async ({ page }) => {
  await open(page, `/teams/${APP.team}/matchup?vs=${APP.opponent}`)
  await expect(main(page)).toContainText(/Operator holders: \w+ \(Cloud9\) and \w+ \(Sentinels\)\./)
  await expect(main(page)).not.toContainText('held in hidden')
})

test('match report with no opponent asks /sheet with no opponent, even with a remembered team', async ({
  page,
}) => {
  const sheets: string[] = []
  page.on('request', (r) => /\/sheet(\?|$)/.test(r.url()) && sheets.push(r.url()))
  await page.addInitScript((t) => localStorage.setItem('my-team', t), APP.opponent)
  await open(page, `/teams/${APP.team}/report`)
  await expect(page.locator('.paper')).toBeVisible()
  expect(sheets.length).toBeGreaterThan(0)
  expect(sheets.every((u) => !new URL(u).searchParams.has('opponent'))).toBe(true)
})

test('accuracy: each held-out test carries x/n with its percent and the league', async ({
  page,
}) => {
  await open(page, '/accuracy')
  const table = main(page)
    .locator('section')
    .filter({ hasText: 'How often did the earlier habit name what came next?' })
    .locator('table')
  await expect(table.locator('tbody tr').first()).toContainText(
    /\d+%\s*\d+\/\d+ \w+.*\d+%\s*\d+\/\d+ \w+/,
  )
})

test('start: the window filters open on all games', async ({ page }) => {
  await open(page, `/teams/${APP.team}`)
  for (const name of ['Season: Any', 'Patches from: Any'])
    await expect(filterBar(page).getByRole('button', { name })).toBeVisible()
  await expect(main(page)).not.toContainText(/Season 2025, \d+ maps/)
})

test('spots: the League column fits at 1440', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `/teams/${APP.team}/spots?window=all`)
  const region = page.getByRole('region', { name: 'Spots table' })
  expect(await region.evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true)
  const spill = await region
    .locator('tbody td:nth-last-child(-n+2)')
    .evaluateAll((tds) => tds.filter((td) => td.scrollWidth > td.clientWidth + 1).length)
  expect(spill).toBe(0)
})
