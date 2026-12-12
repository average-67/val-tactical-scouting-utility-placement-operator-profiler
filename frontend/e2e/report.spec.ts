import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { APP } from './app'
import { VIEWPORTS, open } from './helpers'

/** Shared by both apps: byte-identical. The report editor's own blocks, the planning board and the sheet themes. */

const base = `team=${APP.team}&opponent=${APP.opponent}`
const { board } = APP.report

async function start(page: Page, width = VIEWPORTS[0]) {
  await page.setViewportSize(width)
  page.on('dialog', (d) => d.accept())
  await open(page, `${APP.report.path}?${base}`)
  await page.getByRole('button', { name: 'Edit report' }).click()
  // every run starts from the data version
  await page.getByRole('button', { name: 'Reset all' }).click()
}

const panel = (page: Page) => page.getByLabel('Report editor')

test('checklist: added, ticked, moved across to the cover, kept after a reload, gone after reset', async ({ page }) => {
  await start(page)
  const cover = panel(page).getByRole('region', { name: 'Cover page' })
  const later = panel(page).getByRole('region', { name: 'Later pages' })
  // placed after the last cover section, so it ends the cover
  const last = (await cover.locator('.ed-title > span:first-of-type').last().textContent())!
  await panel(page).getByRole('button', { name: /^After:/ }).click()
  await page.getByRole('option', { name: last, exact: true }).click()
  await panel(page).getByRole('button', { name: 'Checklist' }).click()
  await page.getByRole('textbox', { name: 'New checklist item' }).fill('Confirm side choice')
  await page.getByRole('textbox', { name: 'New checklist item' }).press('Enter')
  await page.getByRole('checkbox', { name: 'Done: Confirm side choice' }).check()
  await expect(page.locator('.rp-cover').getByText('Confirm side choice')).toBeVisible()
  // one step down crosses to the later pages, one step up comes back to the cover
  await cover.getByRole('button', { name: 'Move Checklist down' }).click()
  await expect(later.getByText('Checklist', { exact: true })).toBeVisible()
  await expect(page.locator('.rp-cover').getByText('Confirm side choice')).toHaveCount(0)
  await later.getByRole('button', { name: 'Move Checklist up' }).click()
  await expect(cover.getByText('Checklist', { exact: true })).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: 'Edit report' }).click()
  await expect(page.getByRole('checkbox', { name: 'Done: Confirm side choice' })).toBeChecked()
  await expect(page.locator('.rp-cover').getByText('Confirm side choice')).toBeVisible()
  await page.getByRole('button', { name: 'Reset all' }).click()
  await expect(page.getByText('Confirm side choice')).toHaveCount(0)
})

test('planning board: search adds, arrows reorder and change rows, drag moves, print keeps it without controls', async ({ page }) => {
  await start(page)
  await panel(page).getByRole('button', { name: board.button }).click()
  const [first, second] = board.rows
  const add = page.getByRole('combobox', { name: `Add to ${first}`, exact: true })
  await add.fill(board.names[0])
  await add.press('Enter')
  // a prefix and Enter takes the first name that starts with it
  await add.fill(board.type)
  await add.press('Enter')
  const row = page.getByRole('list', { name: first, exact: true })
  const tokens = row.locator('.ed-token')
  await expect(tokens).toHaveText([board.names[0], board.names[1]])
  // keyboard: right swaps the two, down moves the focused one to the next row
  await tokens.first().focus()
  await page.keyboard.press('ArrowRight')
  await expect(tokens).toHaveText([board.names[1], board.names[0]])
  await expect(page.locator(':focus')).toHaveText(board.names[0])
  await page.keyboard.press('ArrowDown')
  const next = page.getByRole('list', { name: second, exact: true }).locator('.ed-token')
  await expect(next).toHaveText([board.names[0]])
  await expect(tokens).toHaveText([board.names[1]])
  // drag: back from the second row onto the first row's token
  await next.first().dragTo(tokens.first())
  await expect(tokens).toHaveText([board.names[0], board.names[1]])
  await expect(next).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('list', { name: first, exact: true }).locator('.ed-token')).toHaveText([board.names[0], board.names[1]])
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('.ed-board')).toBeVisible()
  await expect(page.locator('.ed-board .ed-add')).toHaveCount(0)
  await page.emulateMedia({ media: 'screen' })
  await page.getByRole('button', { name: 'Edit report' }).click()
  await page.getByRole('button', { name: 'Reset all' }).click()
})

test('planning board works at 390 px with the keyboard', async ({ page }) => {
  await start(page, VIEWPORTS[1])
  await panel(page).getByRole('button', { name: board.button }).click()
  const add = page.getByRole('combobox', { name: `Add to ${board.rows[0]}`, exact: true })
  await add.fill(board.names[0])
  await add.press('Enter')
  const token = page.getByRole('list', { name: board.rows[0], exact: true }).locator('.ed-token')
  await expect(token).toHaveText([board.names[0]])
  const box = await token.boundingBox()
  expect(box!.x + box!.width).toBeLessThanOrEqual(390)
  await token.focus()
  await page.keyboard.press('Delete')
  await expect(token).toHaveCount(0)
  await page.getByRole('button', { name: 'Reset all' }).click()
})

for (const theme of ['light', 'dark'] as const) {
  test(`${theme} sheet prints with its colours and the notices`, async ({ page }) => {
    await start(page)
    await page.getByRole('button', { name: 'Done editing' }).click()
    await page.getByRole('button', { name: theme === 'light' ? 'Light sheet' : 'Dark sheet' }).click()
    await page.emulateMedia({ media: 'print' })
    const paper = page.locator('.paper')
    await expect(paper).toHaveAttribute('data-sheet', theme)
    const bg = await paper.evaluate((el) => getComputedStyle(el).backgroundColor)
    const [r, g, b] = bg.match(/\d+/g)!.map(Number)
    if (theme === 'dark') expect(r + g + b).toBeLessThan(150)
    else expect(r + g + b).toBe(765)
    const css = await paper.locator('style').textContent()
    expect(css).toContain(`${APP.name} isn't endorsed by Riot Games`)
    expect(css).toContain('licensed for this hackathon only')
    if (theme === 'dark') expect(css).toMatch(/@page \{\s*background: #/)
    else expect(css).not.toContain('background: #')
    // the chosen sheet survives a reload
    await page.emulateMedia({ media: 'screen' })
    await page.reload()
    await expect(page.locator('.paper')).toHaveAttribute('data-sheet', theme)
    await page.getByRole('button', { name: 'Light sheet' }).click()
  })
}
