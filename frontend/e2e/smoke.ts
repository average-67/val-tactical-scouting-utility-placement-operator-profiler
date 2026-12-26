import { type Page, expect } from '@playwright/test'
import { test } from './fixtures'
import { APP } from './app'
import { open, percentsWithoutSample, seriousAxe, setTheme, watch } from './helpers'

export function desktopDark() {
  test.use({ viewport: { width: 1440, height: 900 } })
  test.beforeEach(async ({ page }) => {
    await setTheme(page, 'dark')
  })
}

export function phoneDark() {
  test.use({ viewport: { width: 390, height: 844 } })
  test.beforeEach(async ({ page }) => {
    await setTheme(page, 'dark')
  })
}

export async function noOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  )
}

export async function smoke(page: Page, path: string, heading: string | RegExp) {
  const errors = watch(page)
  await open(page, path)
  await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible()
  expect(await percentsWithoutSample(page, APP.percentAllowlist)).toEqual([])
  expect(await seriousAxe(page)).toEqual([])
  return errors
}
