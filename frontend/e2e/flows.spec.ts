import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { APP } from './app'
import { VIEWPORTS, open, watch } from './helpers'

const base = `team=${APP.team}&opponent=${APP.opponent}`

test('every sidebar link navigates and keeps team and window in the URL', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `/?team=${APP.team}&window=all`)
  const links = page.locator('aside nav a')
  const hrefs = (await links.evaluateAll((a) => a.map((x) => (x as HTMLAnchorElement).pathname))).filter((p) => p !== '/')
  expect(hrefs.length).toBeGreaterThanOrEqual(APP.routes.length - 2)
  for (const path of hrefs) {
    await page.locator(`aside nav a[href^="${path}"]`).first().click()
    await expect(page).toHaveURL((u) => u.pathname === path && u.searchParams.get('team') === APP.team && u.searchParams.get('window') === 'all')
    await expect(page.locator('h1').first()).toBeVisible()
  }
})

test('the team picker changes the team in the URL and keeps the page', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `${APP.anyPage}?team=${APP.team}&opponent=${APP.opponent}`)
  await page.locator('aside').getByRole('button', { name: /Scouting|^[A-Z0-9]/ }).first().click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button').filter({ hasText: /\d+ (games|maps)/ }).nth(1).click()
  await expect(page).toHaveURL((u) => u.pathname === APP.anyPage && u.searchParams.get('team') !== APP.team)
})

for (const f of APP.filters) {
  test(`the ${f.name} filter changes the URL and the API request`, async ({ page }) => {
    await page.setViewportSize(VIEWPORTS[0])
    await open(page, `${f.path}?${base}`)
    const request = page.waitForRequest((r) => new URL(r.url()).pathname.startsWith('/api/') && new URL(r.url()).searchParams.has(f.param))
    await f.act(page)
    await expect(page).toHaveURL((u) => u.searchParams.has(f.param))
    const value = new URL(page.url()).searchParams.get(f.param)
    expect(new URL((await request).url()).searchParams.get(f.param)).toBe(value)
  })
}

// A tooltip's sample: "9/19 games", or a count over its games ("120 wards in 57 games").
const SAMPLE = /\d+\/\d+|\d+ [^\n]*?in \d+ (games|maps|rounds)/

/** Moves over the map until a tooltip with a sample shows; returns the point. */
async function hoverMap(page: Page) {
  const map = page.locator('[role=group][aria-label*="Zoom with the buttons"]').first()
  await map.scrollIntoViewIfNeeded()
  // dots are small targets; the heat view answers anywhere
  const heat = page.getByRole('button', { name: 'Heat', exact: true })
  if (await heat.count()) await heat.first().click()
  const box = (await map.boundingBox())!
  const tip = map.locator('[role=status]')
  for (let y = 0.15; y < 0.9; y += 0.1) {
    for (let x = 0.15; x < 0.9; x += 0.1) {
      const at = { x: box.x + box.width * x, y: box.y + box.height * y }
      await page.mouse.move(at.x, at.y)
      if (await tip.filter({ hasText: SAMPLE }).isVisible()) return { map, tip, at, box }
    }
  }
  throw new Error('no tooltip with a sample on the map')
}

test('map: hover shows a tooltip with a sample inside the map, click pins it', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `${APP.mapPage}?${base}`)
  const { tip, at, box } = await hoverMap(page)
  const t = (await tip.boundingBox())!
  expect(t.x).toBeGreaterThanOrEqual(box.x - 1)
  expect(t.y).toBeGreaterThanOrEqual(box.y - 1)
  expect(t.x + t.width).toBeLessThanOrEqual(box.x + box.width + 1)
  expect(t.y + t.height).toBeLessThanOrEqual(box.y + box.height + 1)
  await page.mouse.click(at.x, at.y)
  await page.mouse.move(2, 2)
  await expect(tip.filter({ hasText: SAMPLE })).toBeVisible()
})

test('map: area buttons zoom to a named area and "Whole map" resets', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `${APP.mapPage}?${base}`)
  const bar = page.getByRole('group', { name: 'Show an area' }).first()
  await bar.scrollIntoViewIfNeeded()
  const whole = bar.getByRole('button', { name: 'Whole map' })
  await expect(whole).toHaveAttribute('aria-pressed', 'true')
  expect(await bar.getByRole('button').count()).toBeGreaterThan(2)
  const layer = page.locator('[role=group][aria-label*="Zoom with the buttons"]').first().locator('> div').first()
  const area = bar.getByRole('button').nth(1)
  await area.click()
  await expect(area).toHaveAttribute('aria-pressed', 'true')
  await expect(layer).toHaveAttribute('style', /--s: 2;/)
  await whole.click()
  await expect(whole).toHaveAttribute('aria-pressed', 'true')
  await expect(layer).toHaveAttribute('style', /--s: 1;/)
})

test('report editor: hide a section and edit a sentence, the draft survives a reload, print has no editor', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `${APP.report.path}?${base}`)
  await page.getByRole('button', { name: 'Edit report' }).click()
  const panel = page.getByRole('region', { name: 'Cover page' }).or(page.getByLabel('Report editor')).first()
  await expect(panel).toBeVisible()
  // the last section, so the sentence edited below stays on the page
  const box = page.locator('.ed-title input[type=checkbox]').last()
  const title = (await page.locator('.ed-title').last().textContent())!.trim()
  await box.uncheck()
  const text = page.getByRole('textbox', { name: /^Edit text:/ }).nth(3)
  const sentence = `Edited by the test ${Date.now()}`
  await text.fill(sentence)
  await text.blur()
  await expect(text).toHaveText(sentence)
  await page.reload()
  await page.waitForLoadState('networkidle')
  await page.getByRole('button', { name: 'Edit report' }).click()
  await expect(page.locator('.ed-title input[type=checkbox]').last()).not.toBeChecked()
  await expect(page.getByText(sentence)).toBeVisible()
  await page.getByRole('button', { name: 'Done editing' }).click()
  await expect(page.getByRole('heading', { name: title, exact: true })).toHaveCount(0)
  await page.emulateMedia({ media: 'print' })
  await expect(page.getByLabel('Report editor')).toBeHidden()
  await expect(page.locator('aside nav')).toBeHidden()
  await expect(page.getByText(sentence)).toBeVisible()
  // the printed report carries Riot's notice and the data licence
  await expect(page.locator('.rp-foot')).toContainText(`${APP.name} isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games`)
  await expect(page.locator('.rp-foot')).toContainText('© 2026 Cloud9 Esports')
  // put the saved draft back so the next run starts clean
  await page.emulateMedia({ media: 'screen' })
  await page.getByRole('button', { name: 'Edit report' }).click()
  await page.locator('.ed-title input[type=checkbox]').last().check()
  await page.getByRole('button', { name: new RegExp(`^Reset ${title} to data`) }).click()
})

test.describe('intro', () => {
  test.use({ reducedMotion: 'no-preference' })
  test('plays on a fresh session, not after a reload', async ({ page }) => {
    await page.goto(`/?${base}`)
    await expect(page.locator('.intro')).toBeVisible()
    await expect(page.locator('.intro')).toHaveCount(0, { timeout: 8000 })
    await page.reload()
    await page.locator('h1').first().waitFor()
    await expect(page.locator('.intro')).toHaveCount(0)
  })
})

test('intro is absent when the system asks for reduced motion', async ({ page }) => {
  await page.goto(`/?${base}`)
  await page.locator('h1').first().waitFor()
  await expect(page.locator('.intro')).toHaveCount(0)
})

test('the footer carries Riot notice, the licence line and the data cut', async ({ page }) => {
  await open(page, `/?${base}`)
  const footer = page.locator('footer')
  await expect(footer).toContainText(`${APP.name} isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.`)
  await expect(footer).toContainText('licensed for this hackathon only; aggregated results only')
  await expect(footer).toContainText('By average-67. Not affiliated with Cloud9, JetBrains or GRID.')
  await expect(footer).toContainText(/Data up to .+: [\d,]+ (games|maps), [\d,]+ teams/)
  await expect(footer).not.toContainText(/Data up to [^:]* - /)
})

test('an unknown address shows the 404 page with links to Start and the headline tools', async ({ page }) => {
  const errors = watch(page)
  await page.goto(`/no-such-page?team=${APP.team}`)
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible()
  const main = page.locator('main')
  await expect(main.getByRole('link', { name: 'Start', exact: true })).toBeVisible()
  for (const tool of APP.tools) await expect(main.getByRole('link', { name: tool, exact: true })).toBeVisible()
  expect(errors.filter((e) => !e.includes('404'))).toEqual([])
})

test('a blocked API shows "API not reachable" and recovers on retry', async ({ page }) => {
  // not '**/api/**': that would also block the app's own source file src/api/generated.ts
  const isApi = (u: URL) => u.pathname.startsWith('/api/')
  await page.route(isApi, (r) => r.abort())
  await page.goto(`${APP.anyPage}?${base}`)
  await expect(page.getByRole('heading', { name: 'API not reachable' })).toBeVisible({ timeout: 20_000 })
  await page.unroute(isApi)
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('heading', { name: 'API not reachable' })).toHaveCount(0)
})

test('a page that throws shows the route error screen, and a reload recovers', async ({ page }) => {
  // Break one page's data on purpose: a team list that is not a list makes the shell's consumers throw.
  await page.route('**/api/teams', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"oops":1}' }))
  await page.goto(`${APP.anyPage}?${base}`)
  const error = page.getByRole('heading', { name: 'Something went wrong on this page' })
  await expect(error).toBeVisible()
  await expect(page.getByRole('button', { name: 'Copy details' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Go to Start' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Try again' })).toBeEnabled()
  await page.unroute('**/api/teams')
  await page.reload()
  await expect(page.locator('h1').first()).toBeVisible()
  await expect(error).toHaveCount(0)
})
