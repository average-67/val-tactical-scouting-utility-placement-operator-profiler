import { expect, test } from './fixtures'
import { APP } from './app'
import { VIEWPORTS, open, seriousAxe, setTheme } from './helpers'

/** Shared by both apps: byte-identical. One team dialog for the whole app, the Start layout, the no-opponent empty state. */

const q = `team=${APP.team}`

test('Start has no inline team grid; the team card opens the one dialog and a pick switches the team', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `/?${q}`)
  await expect(page.getByRole('main').getByRole('textbox', { name: 'Search teams' })).toHaveCount(0)
  await page.locator('aside, header').getByRole('button', { name: new RegExp(`^${APP.team.slice(0, 2)}`, 'i') }).filter({ visible: true }).first().click()
  const dialog = page.getByRole('dialog', { name: 'Who are you scouting?' })
  await expect(dialog).toBeVisible()
  await dialog.getByRole('textbox', { name: 'Search teams' }).fill('a')
  const cards = dialog.getByRole('button').filter({ hasText: /\d+ (games|maps)/ })
  await cards.nth(1).click()
  await expect(dialog).toBeHidden()
  await expect(page).toHaveURL((u) => u.pathname === '/' && u.searchParams.get('team') !== APP.team)
})

test('the sidebar team card opens the same dialog', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `/?${q}`)
  await page.locator('aside').getByRole('button', { name: new RegExp(`^${APP.team.slice(0, 2)}`, 'i') }).first().click()
  await expect(page.getByRole('dialog', { name: 'Who are you scouting?' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('the dialog has no serious accessibility issue', async ({ page }) => {
  await setTheme(page, 'light')
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `/?${q}`)
  await page.locator('aside, header').getByRole('button', { name: new RegExp(`^${APP.team.slice(0, 2)}`, 'i') }).filter({ visible: true }).first().click()
  await expect(page.getByRole('dialog')).toBeVisible()
  expect(await seriousAxe(page)).toEqual([])
})

test('Start without a team opens the team page; a pick opens Start for that team', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, '/')
  await expect(page).toHaveURL((u) => u.pathname === '/teams')
  await expect(page.getByRole('heading', { name: 'Choose your team' })).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('searchbox', { name: 'Search teams' }).fill('a')
  const pick = page.getByRole('main').getByRole('listitem').getByRole('button').first()
  await pick.click()
  await expect(page).toHaveURL((u) => u.pathname === '/' && !!u.searchParams.get('team'))
})

for (const vp of VIEWPORTS.concat([{ name: '1024', width: 1024, height: 800 }])) {
  test(`Start tiles leave no gaps at ${vp.name}: tiles in a row share one height`, async ({ page }) => {
    await page.setViewportSize(vp)
    await open(page, `/?${q}`)
    const rows = await page.evaluate(() => {
      const tiles = [...document.querySelectorAll<HTMLElement>('main a.lift')].map((a) => a.getBoundingClientRect())
      const byTop = new Map<number, number[]>()
      for (const r of tiles) byTop.set(Math.round(r.top), [...(byTop.get(Math.round(r.top)) ?? []), Math.round(r.height)])
      return [...byTop.values()]
    })
    expect(rows.length).toBeGreaterThan(2)
    for (const heights of rows) expect(new Set(heights).size, `row heights ${heights}`).toBe(1)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
  })
}

test('Match report without an opponent explains itself and opens the dialog "Who do you play next?"', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `${APP.report.path}?${q}`)
  const empty = page.getByRole('region', { name: 'Pick the opponent' })
  await expect(empty).toContainText('one-page plan for the desk')
  await empty.getByRole('button', { name: /^(Who do you play next|Which team is yours)\?$/ }).click()
  const dialog = page.getByRole('dialog', { name: /^(Who do you play next|Which team is yours)\?$/ })
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button').filter({ hasText: /\d+ (games|maps)/ }).first().click()
  await expect(page).toHaveURL(/opponent=/)
  await expect(page.getByRole('region', { name: 'Pick the opponent' })).toHaveCount(0)
})
