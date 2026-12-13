import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { APP } from './app'
import { open } from './helpers'

const CODE = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight']

const enter = async (page: Page) => {
  for (const key of CODE) await page.keyboard.press(key)
}
const pixels = (page: Page) => page.locator('canvas[data-scene]').evaluate((c: HTMLCanvasElement) => c.toDataURL())

for (const reducedMotion of ['reduce', 'no-preference'] as const) {
  test(`the Konami code switches the backdrop to the numbers and back, reduced motion ${reducedMotion}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion })
    await open(page, `/?team=${APP.team}`)
    const canvas = page.locator('canvas[data-scene]')
    await expect(canvas).toHaveAttribute('data-scene', 'contour')
    const before = await pixels(page)
    await enter(page)
    await expect(canvas).toHaveAttribute('data-scene', 'numbers')
    await expect.poll(() => pixels(page)).not.toBe(before)
    await enter(page)
    await expect(canvas).toHaveAttribute('data-scene', 'contour')
  })
}

test('typing the Konami code into a search box does nothing', async ({ page }) => {
  await open(page, `/?team=${APP.team}`)
  await page.locator('aside, header').getByRole('button', { name: new RegExp(`^${APP.team.slice(0, 2)}`, 'i') }).filter({ visible: true }).first().click()
  await page.getByRole('dialog', { name: 'Who are you scouting?' }).getByRole('textbox', { name: 'Search teams' }).focus()
  await enter(page)
  await expect(page.locator('canvas[data-scene]')).toHaveAttribute('data-scene', 'contour')
})
