import { expect, test } from './fixtures'
import { VIEWPORTS } from './helpers'

const team = 'made-in-brazil'
const meta = 'patches-12.09-12.11'

test.beforeEach(async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
})

const watchScopes = (page: import('@playwright/test').Page) => {
  const windows = new Set<string>()
  const asked: string[] = []
  page.on('request', (r) => {
    if (/\/api\/teams\/[^/]+\/(spots|maps\/utility|operator|habits|overview|players)(\?|$)/.test(r.url())) asked.push(r.url())
  })
  page.on('response', async (r) => {
    if (!/\/api\/teams\/[^/]+\/(spots|maps\/utility|operator|habits|overview|players)(\?|$)/.test(r.url()) || r.status() !== 200) return
    const body = await r.json().catch(() => undefined)
    if (body?.scope?.window) windows.add(body.scope.window)
  })
  return { windows, asked }
}

test('the same URL names the same window on every page but Start and Veto', async ({ page }) => {
  const seen = watchScopes(page)
  for (const path of ['/overview', '/operator', '/habits', '/players', '/spots', '/maps/utility']) {
    await page.goto(`${path}?team=${team}`)
    await expect(page.locator('h1').first()).toBeVisible()
    await page.waitForLoadState('networkidle')
  }
  expect([...seen.windows]).toEqual([meta])
})

test('map pages load with no window in the URL', async ({ page }) => {
  const seen = watchScopes(page)
  for (const path of ['/spots', '/maps/utility']) {
    await page.goto(`${path}?team=${team}`)
    await expect(page.locator('main canvas, main svg, main img').first()).toBeVisible()
    await page.waitForLoadState('networkidle')
  }
  expect(seen.asked.filter((u) => /\/(spots|maps\/utility)\?/.test(u)).every((u) => !u.includes('window='))).toBe(true)
  expect([...seen.windows]).toEqual([meta])
  await expect(page.locator('h1').first().locator('xpath=following::p[1]')).toContainText('Patches 12.09')
})

test('Start tiles rank maps in all games, the map pages in the meta window', async ({ page }) => {
  const spots = watchScopes(page)
  await page.goto(`/?team=${team}`)
  await page.waitForLoadState('networkidle')
  const start = spots.asked.filter((u) => /\/spots\?/.test(u))
  expect(start.length).toBeGreaterThan(0)
  expect(start.every((u) => u.includes('map=haven') && u.includes('window=all'))).toBe(true)
  const next = watchScopes(page)
  await page.goto(`/spots?team=${team}`)
  await page.waitForLoadState('networkidle')
  expect(next.asked.filter((u) => /\/spots\?/.test(u)).every((u) => u.includes('map=lotus'))).toBe(true)
})

test('the report waits for the team window before it opens a draft', async ({ page }) => {
  const opponent = 'sentinels'
  const seeded = 'Seeded draft for the meta window'
  await page.addInitScript(
    ([key, text]) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ cover: [], later: [], hidden: [], off: {}, own: {}, text: { title: text } }))
    },
    [`report-draft:val:${team}:${opponent}:${meta}`, seeded],
  )
  await page.route(new RegExp(`/api/teams/${team}/filters(\\?|$)`), async (route) => {
    await new Promise((r) => setTimeout(r, 2500))
    await route.fallback()
  })
  await page.goto(`/report?team=${team}&opponent=${opponent}`)
  await expect(page.getByText(seeded).first()).toBeVisible({ timeout: 20000 })
  const keys = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('report-draft:')))
  expect(keys.filter((k) => k.endsWith(':all'))).toEqual([])
})
