import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { APP } from './app'
import { VIEWPORTS, open } from './helpers'

const url = `${APP.report.path}?team=${APP.team}&opponent=${APP.opponent}`
const panel = (page: Page) => page.getByLabel('Report editor')

async function start(page: Page) {
  await page.setViewportSize(VIEWPORTS[0])
  page.on('dialog', (d) => d.accept())
  await open(page, url)
  await page.getByRole('button', { name: 'Edit report' }).click()
  await page.getByRole('button', { name: 'Reset all' }).click()
}

const draft = (page: Page) => page.evaluate(() => Object.entries(localStorage).filter(([k]) => k.startsWith('report-draft:')).map(([, v]) => v).join('|'))

test('B13 typed text is saved while typing, without leaving the field', async ({ page }) => {
  await start(page)
  const field = page.getByRole('textbox', { name: /^Edit text/ }).first()
  await field.click()
  await page.keyboard.press('End')
  await page.keyboard.type(' typed now')
  await expect.poll(() => draft(page), { timeout: 5000 }).toContain('typed now')
  await expect(field).toBeFocused()
  await page.getByRole('button', { name: 'Reset all' }).click()
})

test('B13 text typed in the last moment is saved when edit mode is switched off', async ({ page }) => {
  await start(page)
  const field = page.getByRole('textbox', { name: /^Edit text/ }).first()
  await field.click()
  await page.keyboard.press('End')
  await page.keyboard.type(' typed late')
  await page.evaluate(() => {
    const done = [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Done editing')
    done?.click()
  })
  await expect.poll(() => draft(page), { timeout: 3000 }).toContain('typed late')
  await page.getByRole('button', { name: 'Edit report' }).click()
  await page.getByRole('button', { name: 'Reset all' }).click()
})

test('B13 a full or blocked storage says the draft is not saved', async ({ page }) => {
  await page.addInitScript(() => {
    const set = Storage.prototype.setItem
    Storage.prototype.setItem = function (k: string, v: string) {
      if (k.startsWith('report-draft:')) throw new DOMException('full', 'QuotaExceededError')
      return set.call(this, k, v)
    }
  })
  page.on('dialog', (d) => d.accept())
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, url)
  await page.getByRole('button', { name: 'Edit report' }).click()
  await expect(panel(page).getByRole('alert')).toHaveCount(0)
  await panel(page).getByRole('button', { name: 'Note' }).click()
  await expect(panel(page).getByRole('alert')).toContainText('Your draft is not saved')
})

test('B13 applying a template can be undone', async ({ page }) => {
  await start(page)
  await page.setViewportSize(VIEWPORTS[1])
  const rows = panel(page).getByRole('button', { name: /^Drag / })
  const base = await rows.count()
  await panel(page).getByRole('button', { name: 'Note' }).click()
  await panel(page).getByLabel('Template name').fill('c-undo')
  await panel(page).getByRole('button', { name: 'Save current' }).click()
  await panel(page).getByRole('button', { name: 'Checklist' }).click()
  await expect(rows).toHaveCount(base + 2)
  await panel(page).locator('li', { hasText: 'c-undo' }).getByRole('button', { name: 'Apply' }).click()
  await expect(rows).toHaveCount(base + 1)
  const note = panel(page).getByText('replaced your sections')
  await expect(note).toBeVisible()
  await expect(panel(page).getByRole('status').filter({ hasText: 'replaced your sections' })).toHaveCount(0)
  const undo = panel(page).getByRole('button', { name: 'Undo', exact: true })
  expect((await undo.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  await undo.focus()
  await page.keyboard.press('Enter')
  await expect(rows).toHaveCount(base + 2)
  await expect(panel(page).getByRole('heading', { name: 'Templates' })).toBeFocused()
  await panel(page).getByRole('button', { name: 'Delete template c-undo' }).click()
  await page.getByRole('button', { name: 'Reset all' }).click()
})
