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
  await expect(page.getByRole('heading', { name: 'Choose your team' })).toBeVisible()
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
  await expect(page.getByRole('main').getByRole('group', { name: 'Filters' })).toBeVisible()
})

test('the team page has no serious accessibility issue', async ({ page }) => {
  await setTheme(page, 'light')
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, '/teams')
  await expect(page.getByRole('heading', { name: 'Choose your team' })).toBeVisible()
  expect(await seriousAxe(page)).toEqual([])
})

test('Start without a team opens the team page; a pick opens Start for that team', async ({
  page,
}) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, '/')
  await expect(page).toHaveURL((u) => u.pathname === '/teams')
  await expect(page.getByRole('heading', { name: 'Choose your team' })).toBeVisible()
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

test('Match report without your team explains itself and lists the teams inline, with no dialog button', async ({
  page,
}) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `${APP.report.url}`)
  const empty = page.getByRole('region', { name: 'Pick your team' })
  await expect(page.getByText(/for the desk/)).toBeVisible()
  await expect(empty.getByRole('button', { name: 'Which team are you?' })).toHaveCount(0)
  await empty.getByRole('searchbox', { name: 'Search teams' }).fill('Sentinels')
  await empty.getByRole('button', { name: /Sentinels/ }).click()
  await expect(page).toHaveURL(/vs=sentinels/)
  await expect(page.getByRole('region', { name: 'Pick your team' })).toHaveCount(0)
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

test('your team is remembered on this device and fills in Match report and Head to head; the head reads "<them> vs <you>"', async ({
  page,
}) => {
  await page.setViewportSize(VIEWPORTS[0])
  await page.addInitScript((t) => localStorage.setItem('my-team', t), APP.opponent)
  for (const path of [APP.report.url, `${APP.teamPath}/matchup`]) {
    await open(page, `${path}`)
    await expect(page).toHaveURL(new RegExp(`vs=${APP.opponent}`))
    await expect(page.locator('h1').first()).toHaveText(/ vs /)
  }
})

test('a pick in the prompt is remembered for the next page', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `${APP.report.url}`)
  await page
    .getByRole('region', { name: 'Pick your team' })
    .getByRole('searchbox', { name: 'Search teams' })
    .fill('Sentinels')
  await page
    .getByRole('region', { name: 'Pick your team' })
    .getByRole('button', { name: /Sentinels/ })
    .click()
  await expect(page).toHaveURL(/vs=/)
  const picked = new URL(page.url()).searchParams.get('vs')
  await open(page, `/teams/${APP.team}/matchup`)
  await expect(page).toHaveURL(new RegExp(`vs=${picked}`))
})

test('your team not in the data: the report says so and still renders without the parts aimed at you', async ({
  page,
}) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `${APP.report.url}`)
  await page.getByRole('button', { name: 'My team is not in the data' }).click()
  await expect(
    page.getByRole('status').filter({ hasText: 'Your team is not in the data' }),
  ).toBeVisible()
  await expect(page.locator('h1').first()).toHaveText(/ vs your team$/)
  await expect(page.getByRole('button', { name: /^Print/ })).toBeVisible()
  await expect(page.locator('main')).not.toContainText(
    /Banned against them by|Our casts reach|Meetings with you/,
  )
  await open(page, `/teams/${APP.team}/matchup`)
  await expect(
    page.getByRole('status').filter({ hasText: 'Your team is not in the data' }),
  ).toBeVisible()
})

test('the report can be made for one team alone, and an opponent can be added or dropped', async ({
  page,
}) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `${APP.report.url}`)
  await page.getByRole('button', { name: 'Report for this team alone' }).click()
  await expect(page).toHaveURL(/solo=true/)
  await expect(page.getByRole('region', { name: 'Pick your team' })).toHaveCount(0)
  await expect(
    page.getByRole('status').filter({ hasText: 'Your team is not in the data' }),
  ).toHaveCount(0)
  await expect(page.locator('h1').first()).not.toContainText(' vs ')
  await expect(page.getByRole('button', { name: /^Print/ })).toBeVisible()
  await expect(page.locator('main')).not.toContainText(/your team|Our casts reach/)
})
