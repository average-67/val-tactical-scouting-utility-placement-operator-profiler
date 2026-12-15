import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { APP } from './app'
import { setTheme } from './helpers'

const WINDOW = 'all'
const WIDTHS = [375, 768, 1440]
const THEMES = ['dark', 'light'] as const
const INSTALL = new Date('2026-12-01T11:59:00Z')
const PAUSE = new Date('2026-12-01T12:00:00Z')
const SETTLE = 5000

const verdict = (p: Page) => p.locator('main [data-attn=verdict]')

const OPEN = ['/accuracy', '/about', '/teams']
const urlOf = (path: string) =>
  OPEN.includes(path)
    ? path
    : `${APP.teamPath}${path === '/' ? '' : path.replace('/maps/utility', '/utility')}`

const ROUTES: { path: string; extra?: string; ready: (p: Page) => Locator }[] = [
  { path: '/', ready: (p) => verdict(p).locator('li').first() },
  {
    path: '/report',
    extra: `&vs=${APP.opponent}`,
    ready: (p) => p.getByRole('heading', { name: /^Maps: their comp/ }),
  },
  { path: '/spots', ready: verdict },
  { path: '/players', ready: verdict },
  { path: '/habits', ready: verdict },
  { path: '/overview', ready: verdict },
  { path: '/veto', ready: verdict },
  { path: '/counters', ready: verdict },
  { path: '/matchup', extra: `&vs=${APP.opponent}`, ready: verdict },
  { path: '/operator', ready: verdict },
  { path: '/maps/utility', ready: verdict },
  { path: '/accuracy', ready: verdict },
  { path: '/about', ready: (p) => p.locator('main h2').first() },
  {
    path: '/teams',
    ready: (p) => p.getByRole('main').getByRole('listitem').getByRole('button').first(),
  },
]

async function quiet(page: Page, open: Set<unknown>) {
  let calm = 0
  for (let i = 0; i < 300 && calm < 10; i += 1) {
    await page.clock.runFor(100)
    await page.waitForTimeout(50)
    calm = open.size === 0 ? calm + 1 : 0
  }
  expect(open.size, 'requests still open').toBe(0)
}

const decodeImages = (page: Page) =>
  page.evaluate(() => {
    const urls = new Set<string>()
    for (const el of document.querySelectorAll('*'))
      for (const m of getComputedStyle(el).backgroundImage.matchAll(/url\("?([^")]+)"?\)/g))
        urls.add(m[1])
    const images = [...document.images].map((i) => ((i.loading = 'eager'), i))
    const backgrounds = [...urls].map((u) => Object.assign(new Image(), { src: u }))
    return Promise.all([...images, ...backgrounds].map((i) => i.decode().catch(() => undefined)))
  })

async function settle(page: Page, ready: Locator, open: Set<unknown>) {
  await expect(async () => {
    await page.clock.runFor(100)
    await expect(ready).toBeVisible({ timeout: 250 })
    await expect(page.locator('main dl').getByText('Maps won')).toBeVisible({ timeout: 250 })
    await expect(page.locator('footer').getByText(/^Data up to/)).toBeVisible({ timeout: 250 })
  }).toPass({ timeout: 30_000 })
  await quiet(page, open)
  await decodeImages(page)
  await page.waitForTimeout(1000)
  await quiet(page, open)
  await page.clock.runFor(SETTLE)
  await expect(ready).toBeVisible()
  await expect(page.getByLabel('Loading')).toHaveCount(0)
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.getByText('Reading their rounds…')).toHaveCount(0)
}

for (const route of ROUTES) {
  for (const width of WIDTHS) {
    for (const theme of THEMES) {
      test(`${route.path} at ${width} in ${theme}`, async ({ page }) => {
        await setTheme(page, theme)
        await page.addInitScript(() => {
          let seed = 67
          addEventListener('resize', () => (seed = 67))
          Math.random = () => {
            seed = (seed + 0x6d2b79f5) | 0
            let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296
          }
        })
        await page.setViewportSize({ width, height: 900 })
        const open = new Set<unknown>()
        page.on('request', (r) => open.add(r))
        page.on('requestfinished', (r) => open.delete(r))
        page.on('requestfailed', (r) => open.delete(r))
        await page.clock.install({ time: INSTALL })
        await page.clock.pauseAt(PAUSE)
        await page.goto(`${urlOf(route.path)}?window=${WINDOW}${route.extra ?? ''}`)
        await settle(page, route.ready(page), open)
        await expect(page).toHaveScreenshot(
          `${route.path.replace(/\W+/g, '-')}-${width}-${theme}.png`,
          { fullPage: true, animations: 'disabled', threshold: 0, maxDiffPixels: 0 },
        )
      })
    }
  }
}
