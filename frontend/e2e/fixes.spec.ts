import { expect, test } from './fixtures'
import { APP } from './app'
import { VIEWPORTS, open, watch } from './helpers'

/** Shared by both apps: byte-identical. The fixes of the 2026-12-12 review that live in shared code. */

const q = `team=${APP.team}`

test('the clear button on your team stays cleared: the remembered team does not fill straight back in', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
  await page.addInitScript((t) => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('my-team', t)
      sessionStorage.setItem('seeded', '1')
    }
  }, APP.opponent)
  await open(page, `${APP.report.path}?${q}`)
  await expect(page).toHaveURL(new RegExp(`opponent=${APP.opponent}`))
  await page.getByRole('button', { name: 'Clear your team' }).click()
  await expect(page.getByRole('region', { name: 'Pick your team' })).toBeVisible()
  await expect(page).not.toHaveURL(/opponent=/)
  expect(await page.evaluate(() => localStorage.getItem('my-team'))).toBeNull()
})

test('Start links carry its all-games window, so the page they open counts the same games', async ({ page }) => {
  await open(page, `/?${q}`)
  const hrefs = await page.locator('main a.lift, main [data-attn=sure-card] a').evaluateAll((a) => a.map((x) => (x as HTMLAnchorElement).href))
  expect(hrefs.length).toBeGreaterThan(3)
  for (const h of hrefs) expect(new URL(h).searchParams.get('window')).toBe('all')
})

test('a new team shows loading, never the last team\'s numbers under the new name', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `/?${q}`)
  // the next team's answers arrive late, as from a cold server
  await page.route(
    (u) => u.pathname.startsWith('/api/teams/') && !u.pathname.startsWith(`/api/teams/${APP.team}/`),
    async (route) => {
      await new Promise((r) => setTimeout(r, 1500))
      await route.fallback()
    },
  )
  await page.getByRole('button', { name: 'Change team' }).click()
  await expect(page).toHaveURL((u) => u.pathname === '/teams')
  await page.getByRole('main').getByRole('listitem').getByRole('button').filter({ hasNotText: 'Cloud9' }).first().click()
  await expect(page).not.toHaveURL(new RegExp(`team=${APP.team}(&|$)`))
  await expect(page.getByLabel('Loading').first()).toBeVisible()
})

test('report sheet: no kicker above the title, and the printed head names your team when it is not in the data', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `${APP.report.path}?${q}&opponent=${APP.opponent}`)
  await expect(page.locator('.paper')).toBeVisible()
  await expect(page.locator('.paper')).not.toContainText('Match report ·')
  await open(page, `${APP.report.path}?${q}`)
  await page.getByRole('button', { name: 'My team is not in the data' }).click()
  await expect(page.locator('.paper')).toBeVisible()
  const head = await page.locator('.paper style').textContent()
  expect(head).toMatch(/vs your team"/)
  expect(head).not.toMatch(/ vs "/)
})

test('blocked storage: the page still gets a theme, and the theme button still switches it', async ({ page }) => {
  const errors = watch(page)
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new Error('storage blocked')
      },
    })
  })
  await page.goto(`/?${q}`)
  await page.locator('h1').first().waitFor()
  const theme = await page.evaluate(() => document.documentElement.dataset.theme)
  expect(theme).toMatch(/^(dark|light)$/)
  await page.getByRole('button', { name: /^Switch to (light|dark) theme$/ }).first().click()
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.theme)).not.toBe(theme)
  expect(errors.filter((e) => /storage blocked/.test(e))).toEqual([])
})

test('the team search box takes focus when the team window opens', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `/veto?${q}`)
  await page.getByRole('main').getByRole('button', { name: 'Pick a team' }).first().click()
  await expect(page.getByRole('dialog', { name: 'Which team are you?' }).getByRole('textbox', { name: 'Search teams' })).toBeFocused()
})
