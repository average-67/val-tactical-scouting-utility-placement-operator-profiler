import { test as base, expect, type Page } from '@playwright/test'

export { expect }

export const test = base.extend<{ allowErrors: boolean }>({
  allowErrors: [false, { option: true }],
  page: async ({ page, allowErrors }, provide) => {
    const errors: string[] = []
    page.on('console', (m) => m.type() === 'error' && errors.push(`console: ${m.text()}`))
    page.on('pageerror', (e) => errors.push(`exception: ${e.message}`))
    page.on('response', (r) => {
      const url = new URL(r.url())
      if (url.pathname.startsWith('/api/') && r.status() >= 400)
        errors.push(`api ${r.status()}: ${url.pathname}`)
    })
    await provide(page)
    if (!allowErrors) expect(errors).toEqual([])
  },
})

export async function settled(page: Page) {
  await page.locator('h1').first().waitFor()
  await page.waitForLoadState('networkidle')
  await expect(page.getByLabel('Loading')).toHaveCount(0)
}

export async function open(page: Page, path: string) {
  await page.goto(path)
  await settled(page)
}

export type Journey = { name: string; run: (page: Page) => Promise<void> }

export function journeys(list: Journey[]) {
  for (const { name, run } of list) test(name, ({ page }) => run(page))
}
