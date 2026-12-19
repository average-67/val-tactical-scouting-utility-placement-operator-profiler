import { expect, test } from './fixtures'
import { VIEWPORTS, filterBar } from './helpers'

const team = 'mibr-gc'
const meta = 'patches-12.09-12.11'

test.beforeEach(async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
})

const watchScopes = (page: import('@playwright/test').Page) => {
  const windows = new Set<string>()
  const asked: string[] = []
  page.on('request', (r) => {
    if (
      /\/api\/teams\/[^/]+\/(spots|maps\/utility|operator|habits|overview|players)(\?|$)/.test(
        r.url(),
      )
    )
      asked.push(r.url())
  })
  page.on('response', async (r) => {
    if (
      !/\/api\/teams\/[^/]+\/(spots|maps\/utility|operator|habits|overview|players)(\?|$)/.test(
        r.url(),
      ) ||
      /\/(overview|operator)\?window=all$/.test(r.url()) ||
      r.status() !== 200
    )
      return
    const body = await r.json().catch(() => undefined)
    if (body?.scope?.window) windows.add(body.scope.window)
  })
  return { windows, asked }
}

test('the same URL names the same window on every page but Start and Veto', async ({ page }) => {
  const seen = watchScopes(page)
  for (const path of ['/overview', '/operator', '/habits', '/players', '/spots', '/utility']) {
    await page.goto(`/teams/${team}${path}`)
    await expect(page.locator('h1').first()).toBeVisible()
    await page.waitForLoadState('networkidle')
  }
  expect([...seen.windows]).toEqual([meta])
})

test('map pages load with no window in the URL', async ({ page }) => {
  const seen = watchScopes(page)
  for (const path of ['/spots', '/utility']) {
    await page.goto(`/teams/${team}${path}`)
    await expect(page.locator('main canvas, main svg, main img').first()).toBeVisible()
    await page.waitForLoadState('networkidle')
  }
  expect(
    seen.asked
      .filter((u) => /\/(spots|maps\/utility)\?/.test(u))
      .every((u) => !u.includes('window=')),
  ).toBe(true)
  expect([...seen.windows]).toEqual([meta])
  await expect(filterBar(page).getByRole('button', { name: /^Patches from: 12\.09/ })).toBeVisible()
})

test('Start tiles rank maps in all games, the map pages in the meta window', async ({ page }) => {
  const spots = watchScopes(page)
  await page.goto(`/teams/${team}`)
  await page.waitForLoadState('networkidle')
  const start = spots.asked.filter((u) => /\/spots\?/.test(u))
  expect(start.length).toBeGreaterThan(0)
  expect(start.every((u) => u.includes('map=haven') && u.includes('window=all'))).toBe(true)
  const next = watchScopes(page)
  await page.goto(`/teams/${team}/spots`)
  await page.waitForLoadState('networkidle')
  expect(next.asked.filter((u) => /\/spots\?/.test(u)).every((u) => u.includes('map=lotus'))).toBe(
    true,
  )
})

test('the report waits for the team window before it opens a draft', async ({ page }) => {
  const opponent = 'low-cortisol'
  const seeded = 'Seeded draft for the meta window'
  const wrong = 'Draft that belongs to all games'
  const draft = (text: string) => ({
    cover: [],
    later: [],
    hidden: [],
    off: {},
    own: {},
    text: { 'cover/title': text },
  })
  await page.addInitScript(
    ([metaKey, allKey, a, b]) => {
      if (localStorage.getItem(metaKey)) return
      localStorage.setItem(metaKey, a)
      localStorage.setItem(allKey, b)
    },
    [
      `report-draft:val:${team}:${opponent}:${meta}`,
      `report-draft:val:${team}:${opponent}:all`,
      JSON.stringify(draft(seeded)),
      JSON.stringify(draft(wrong)),
    ],
  )
  let release = () => {}
  const held = new Promise<void>((r) => (release = r))
  await page.route(new RegExp(`/api/teams/${team}/filters(\\?|$)`), async (route) => {
    await held
    await route.fallback()
  })
  const sheet = page.waitForResponse((r) => /\/sheet\?/.test(r.url()) && r.status() === 200)
  await page.goto(`/teams/${team}/report?vs=${opponent}`)
  await sheet
  await page.waitForTimeout(1500)
  await expect(page.getByText(wrong)).toHaveCount(0)
  await expect(page.getByText(seeded)).toHaveCount(0)
  release()
  await expect(page.getByText(seeded).first()).toBeVisible({ timeout: 20000 })
  await expect(page.getByText(wrong)).toHaveCount(0)
})
