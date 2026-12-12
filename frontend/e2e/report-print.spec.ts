import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { APP } from './app'
import { VIEWPORTS, open } from './helpers'

/** Shared by both apps: byte-identical. The printed report is compact: 1 to 3 A4 pages of large icons and a few values, the same as on screen. */

const base = `team=${APP.team}&opponent=${APP.opponent}`

async function sheet(page: Page, theme: 'light' | 'dark') {
  await page.setViewportSize(VIEWPORTS[0])
  await page.addInitScript((t) => localStorage.setItem('report-sheet-theme', JSON.stringify(t)), theme)
  await open(page, `${APP.report.path}?${base}`)
  await page.locator('.rp-cover .rp-tile').first().waitFor()
  // the operator timing of each map is drawn after the page; wait until the network is quiet again
  await page.waitForLoadState('networkidle')
}

/** Page objects of the PDF, counted in the file; Chromium writes `/Type /Page` once per page. */
const pages = (pdf: Buffer) => pdf.toString('latin1').match(/\/Type\s*\/Page(?![s\w])/g)?.length ?? 0

for (const theme of ['light', 'dark'] as const) {
  test(`${theme} sheet prints on 1 to 3 A4 pages`, async ({ page }) => {
    await sheet(page, theme)
    await page.emulateMedia({ media: 'print' })
    const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true })
    expect(pages(pdf)).toBeGreaterThanOrEqual(1)
    expect(pages(pdf)).toBeLessThanOrEqual(3)
  })
}

test('compact cover: a few large icons, each value with its x/n, no server PDF', async ({ page }) => {
  await sheet(page, 'light')
  const tiles = page.locator('.rp-cover .rp-tile')
  expect(await tiles.count()).toBeGreaterThanOrEqual(3)
  for (const tile of await tiles.all()) {
    await expect(tile).toContainText(/\d+\/\d+/)
    const icon = await tile.locator('.rp-ico > *').first().boundingBox()
    expect(icon!.height).toBeGreaterThanOrEqual(40)
  }
  // short labels, not paragraphs
  const words = await page.locator('.rp-cover').evaluate((el) => (el.textContent ?? '').split(/\s+/).length)
  expect(words).toBeLessThan(160)
  await expect(page.locator('a[href*="sheet.pdf"]')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Print / Save as PDF' })).toBeVisible()
})

test('the sheet on screen is the width it prints: A4 content, same text size', async ({ page }) => {
  await sheet(page, 'light')
  const on = await page.locator('.paper').evaluate((el) => ({ w: el.getBoundingClientRect().width, f: getComputedStyle(el).fontSize }))
  await page.emulateMedia({ media: 'print' })
  const off = await page.locator('.paper').evaluate((el) => ({ f: getComputedStyle(el).fontSize }))
  expect(Math.round(on.w)).toBe(Math.round((210 / 25.4) * 96))
  expect(off.f).toBe(on.f)
})

test('with the planning board and a checklist added, the sheet still prints on 3 pages or fewer', async ({ page }) => {
  await sheet(page, 'light')
  page.on('dialog', (d) => d.accept())
  await page.getByRole('button', { name: 'Edit report' }).click()
  await page.getByRole('button', { name: 'Reset all' }).click()
  const panel = page.getByLabel('Report editor')
  await panel.getByRole('button', { name: APP.report.board.button }).click()
  await panel.getByRole('button', { name: 'Checklist' }).click()
  await page.getByRole('button', { name: 'Done editing' }).click()
  await page.emulateMedia({ media: 'print' })
  const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true })
  expect(pages(pdf)).toBeLessThanOrEqual(3)
  await page.emulateMedia({ media: 'screen' })
  await page.getByRole('button', { name: 'Edit report' }).click()
  await page.getByRole('button', { name: 'Reset all' }).click()
})
