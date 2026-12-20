import { expect, test } from './fixtures'
import { APP } from './app'
import { VIEWPORTS, open, seriousAxe, setTheme } from './helpers'

test('Start has no inline team grid; the team card opens the team page and a pick switches the team', async ({
  page,
}) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `/teams/${APP.team}`)
  await expect(page.getByRole('main').getByRole('textbox', { name: 'Search teams' })).toHaveCount(0)
  await page
    .locator('aside, header')
    .getByRole('link', { name: new RegExp(`^${APP.team.slice(0, 2)}`, 'i') })
    .filter({ visible: true })
    .first()
    .click()
  await expect(page).toHaveURL((u) => u.pathname === '/teams')
  await expect(page.getByRole('heading', { name: 'Choose the team to scout' })).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('searchbox', { name: 'Search teams' }).fill('Sentinels')
  await page
    .getByRole('main')
    .getByRole('listitem')
    .getByRole('button', { name: /Sentinels/ })
    .click()
  await expect(page).toHaveURL((u) => u.pathname === '/teams/sentinels')
})

test('the team page has the same filter bar as Head to head', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, '/teams')
  const bar = page.getByRole('main').getByRole('group', { name: 'Filters' })
  await bar.getByRole('button', { name: /^Filters/ }).click()
  await page.getByRole('button', { name: 'EMEA' }).click()
  await page.keyboard.press('Escape')
  await expect(bar.getByRole('button', { name: /^Edit region: .*EMEA/ })).toBeVisible()
  await expect(bar.getByRole('button', { name: 'Clear all' })).toBeVisible()
})

test('the team page has no serious accessibility issue', async ({ page }) => {
  await setTheme(page, 'light')
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, '/teams')
  await expect(page.getByRole('heading', { name: 'Choose the team to scout' })).toBeVisible()
  expect(await seriousAxe(page)).toEqual([])
})

test('Start without a team opens the team page; a pick opens Start for that team', async ({
  page,
}) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, '/')
  await expect(page).toHaveURL((u) => u.pathname === '/teams')
  await expect(page.getByRole('heading', { name: 'Choose the team to scout' })).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('searchbox', { name: 'Search teams' }).fill('Sentinels')
  const pick = page
    .getByRole('main')
    .getByRole('listitem')
    .getByRole('button', { name: /Sentinels/ })
  await pick.click()
  await expect(page).toHaveURL((u) => u.pathname === '/teams/sentinels')
})

for (const vp of VIEWPORTS.concat([{ name: '1024', width: 1024, height: 800 }])) {
  test(`Start tiles leave no gaps at ${vp.name}: tiles in a row share one height`, async ({
    page,
  }) => {
    await page.setViewportSize(vp)
    await open(page, `/teams/${APP.team}`)
    const rows = await page.evaluate(() => {
      const tiles = [...document.querySelectorAll<HTMLElement>('main a.lift')].map((a) =>
        a.getBoundingClientRect(),
      )
      const byTop = new Map<number, number[]>()
      for (const r of tiles)
        byTop.set(Math.round(r.top), [
          ...(byTop.get(Math.round(r.top)) ?? []),
          Math.round(r.height),
        ])
      return [...byTop.values()]
    })
    expect(rows.length).toBeGreaterThan(2)
    for (const heights of rows) expect(new Set(heights).size, `row heights ${heights}`).toBe(1)
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    ).toBeLessThanOrEqual(0)
  })
}

test('Match report opens on the scouted team alone, and Choose opponent lists only teams that met them', async ({
  page,
}) => {
  await page.setViewportSize(VIEWPORTS[0])
  await page.addInitScript((t) => localStorage.setItem('my-team', t), APP.opponent)
  await open(page, `${APP.report.url}`)
  await expect(page).not.toHaveURL(/vs=/)
  await expect(page.locator('h1').first()).not.toContainText(' vs ')
  await expect(page.getByRole('region', { name: 'Pick your team' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Print/ })).toBeVisible()
  await expect(page.locator('main')).not.toContainText(/your team|Our casts reach/)
  await page.getByRole('button', { name: 'Opponent: Choose opponent' }).click()
  const list = page.getByRole('listbox', { name: 'Opponent' })
  await expect(list.getByRole('option').first()).toBeVisible()
  await expect(list.getByRole('option', { disabled: true })).toHaveCount(0)
  const filters = await (await page.request.get(`/api/teams/${APP.team}/filters`)).json()
  const teams: { slug: string; name: string }[] = await (
    await page.request.get('/api/teams')
  ).json()
  const withMaps = new Set(filters.teams_with_maps.map((t: { team: string }) => t.team))
  const met = new Set(
    filters.opponents.map((o: { team: string }) => o.team).filter((t: string) => withMaps.has(t)),
  )
  const names = teams.filter((t) => met.has(t.slug)).map((t) => t.name)
  expect(names.length).toBeLessThan(teams.length - 1)
  await expect(list.getByRole('option')).toHaveCount(names.length)
  for (const n of names) await expect(list.getByRole('option', { name: n })).toBeVisible()
  await page.getByRole('combobox', { name: 'Search opponent' }).fill('Sentinels')
  await list.getByRole('option', { name: /Sentinels/ }).click()
  await expect(page).toHaveURL(/vs=sentinels/)
  await expect(page.locator('h1').first()).toContainText(' vs ')
})

test('Head to head without your team lists the teams inline, and a pick sets your team', async ({
  page,
}) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `/teams/${APP.team}/matchup`)
  const empty = page.getByRole('region', { name: 'Pick your team' })
  await expect(empty.getByRole('searchbox', { name: 'Search teams' })).toBeVisible()
  await empty.getByRole('searchbox', { name: 'Search teams' }).fill('Sentinels')
  await empty.getByRole('button', { name: /Sentinels/ }).click()
  await expect(page).toHaveURL(/vs=sentinels/)
})

test('your team is remembered on this device and fills in Head to head; the head reads "<them> vs <you>"', async ({
  page,
}) => {
  await page.setViewportSize(VIEWPORTS[0])
  await page.addInitScript((t) => localStorage.setItem('my-team', t), APP.opponent)
  await open(page, `${APP.teamPath}/matchup`)
  await expect(page).toHaveURL(new RegExp(`vs=${APP.opponent}`))
  await expect(page.locator('h1').first()).toHaveText(/ vs /)
})

test('an opponent picked on the report is remembered for the next page', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `${APP.report.url}`)
  await page.getByRole('button', { name: 'Opponent: Choose opponent' }).click()
  await page.getByRole('combobox', { name: 'Search opponent' }).fill('Sentinels')
  await page
    .getByRole('listbox', { name: 'Opponent' })
    .getByRole('option', { name: /Sentinels/ })
    .click()
  await expect(page).toHaveURL(/vs=/)
  const picked = new URL(page.url()).searchParams.get('vs')
  await open(page, `/teams/${APP.team}/matchup`)
  await expect(page).toHaveURL(new RegExp(`vs=${picked}`))
})

test('your team not in the data: head to head says so, and the report stays on the scouted team alone', async ({
  page,
}) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `/teams/${APP.team}/matchup`)
  await page.getByRole('button', { name: 'My team is not in the data' }).click()
  await expect(
    page.getByRole('status').filter({ hasText: 'Your team is not in the data' }),
  ).toBeVisible()
  await open(page, `${APP.report.url}`)
  await expect(page.locator('h1').first()).not.toContainText(' vs ')
  await expect(
    page.getByRole('status').filter({ hasText: 'Your team is not in the data' }),
  ).toHaveCount(0)
})

test('clearing the opponent takes the report back to the scouted team alone', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `${APP.report.url}?vs=${APP.opponent}`)
  await expect(page.locator('h1').first()).toContainText(' vs ')
  await page.getByRole('button', { name: 'Clear opponent' }).click()
  await expect(page).not.toHaveURL(/vs=/)
  await expect(page.locator('h1').first()).not.toContainText(' vs ')
  await expect(page.getByRole('button', { name: 'Opponent: Choose opponent' })).toBeVisible()
  await expect(page.locator('main')).not.toContainText(/your team|Our casts reach/)
})

test('in a Last N window the report says why no opponent can be chosen', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `${APP.report.url}?window=last-10`)
  await expect(page.getByText(/^Not with Last N maps/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Opponent: Choose opponent' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Print/ })).toBeVisible()
})
