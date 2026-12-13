import type { Locator, Page } from '@playwright/test'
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
const said = (page: Page) => page.locator('.ed-said')
const center = async (l: Locator) => {
  const b = (await l.boundingBox())!
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
}
/** Both ends on screen and clear of the sticky header: the target in the middle, then the start if that hid it. */
const reach = async (from: Locator, to: Locator) => {
  await to.evaluate((e) => e.scrollIntoView({ block: 'center' }))
  const a = (await from.boundingBox())!
  const h = from.page().viewportSize()!.height
  if (a.y < 160 || a.y + a.height > h) await from.evaluate((e) => e.scrollIntoView({ block: 'center' }))
}
/** A keyboard move: the key, then wait until the drag says where it is, as a screen reader user would. */
async function key(page: Page, k: string, heard: string | RegExp) {
  const region = page.locator('[id^="DndLiveRegion"]').filter({ hasText: heard })
  await page.keyboard.press(k)
  // dnd-kit starts listening for the arrows a tick after the pick-up; on a busy machine an arrow pressed before that is lost, so it is pressed again
  let tries = 0
  await expect(async () => {
    if (tries++ > 0 && k !== 'Space' && (await region.count()) === 0) await page.keyboard.press(k)
    await expect(region).toHaveCount(1, { timeout: 2000 })
  }).toPass({ timeout: 10_000 })
}

/** A pointer drag in small steps, as a hand moves: dnd-kit starts after a few pixels and follows each move. */
async function drag(page: Page, from: Locator, to: Locator, at?: { x: number; y: number }) {
  await reach(from, to)
  const a = await center(from)
  const box = (await to.boundingBox())!
  const b = at ? { x: box.x + box.width * at.x, y: box.y + box.height * at.y } : { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  await page.mouse.move(a.x, a.y)
  await page.mouse.down()
  for (let i = 1; i <= 15; i += 1) await page.mouse.move(a.x + ((b.x - a.x) * i) / 15, a.y + ((b.y - a.y) * i) / 15)
  await page.mouse.up()
}

/** A finger: press, hold past the touch delay, slide, lift. */
async function touchDrag(page: Page, from: Locator, to: Locator) {
  const cdp = await page.context().newCDPSession(page)
  await reach(from, to)
  const a = await center(from)
  const b = await center(to)
  const touch = (type: string, x: number, y: number) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
  await touch('touchStart', a.x, a.y)
  await page.waitForTimeout(400)
  for (let i = 1; i <= 15; i += 1) await touch('touchMove', a.x + ((b.x - a.x) * i) / 15, a.y + ((b.y - a.y) * i) / 15)
  await touch('touchEnd', b.x, b.y)
}

/** Adds the planning board right after the first cover section, so data tiles and rows share the screen. */
async function boardAfterFirst(page: Page) {
  const first = (await panel(page).getByRole('region', { name: 'Cover page' }).locator('.ed-title > span:first-of-type').first().textContent())!
  await panel(page).getByRole('button', { name: /^After:/ }).click()
  await page.getByRole('option', { name: first, exact: true }).click()
  await panel(page).getByRole('button', { name: board.button }).click()
}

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
  await drag(page, next.first(), tokens.first())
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
  // the keyboard stays in the row: the add box takes the focus
  await expect(page.getByRole('combobox', { name: `Add to ${board.rows[0]}`, exact: true })).toBeFocused()
  await page.getByRole('button', { name: 'Reset all' }).click()
})

test('keyboard drag: Space picks a name up, arrows move it between slots and rows, Space drops it, the live region says where', async ({ page }) => {
  await start(page)
  await panel(page).getByRole('button', { name: board.button }).click()
  const [first, second] = board.rows
  const add = page.getByRole('combobox', { name: `Add to ${first}`, exact: true })
  for (const n of board.names.slice(0, 2)) {
    await add.fill(n)
    await add.press('Enter')
  }
  const tokens = page.getByRole('list', { name: first, exact: true }).locator('.ed-token')
  await tokens.first().focus()
  await key(page, 'Space', `${board.names[0]} is over ${first}, place 1.`)
  await key(page, 'ArrowRight', `${board.names[0]} is over ${first}, place 2.`)
  await page.keyboard.press('Space')
  await expect(tokens).toHaveText([board.names[1], board.names[0]])
  await expect(said(page)).toHaveText(`${board.names[0]}: ${first}, 2 of 2.`)
  await tokens.last().focus()
  await key(page, 'Space', `${board.names[0]} is over ${first}, place 2.`)
  await key(page, 'ArrowDown', `${board.names[0]} is over ${second}.`)
  await page.keyboard.press('Space')
  await expect(page.getByRole('list', { name: second, exact: true }).locator('.ed-token')).toHaveText([board.names[0]])
  await expect(said(page)).toHaveText(`${board.names[0]}: ${second}, 1 of 1.`)
  // let go on the board but not on a row, it goes back; dragged off the board, it leaves its row
  await drag(page, page.getByRole('list', { name: second, exact: true }).locator('.ed-token'), page.locator('.ed-board .ed-help').first())
  await expect(said(page)).toContainText('Cannot move there')
  await expect(page.getByRole('list', { name: second, exact: true }).locator('.ed-token')).toHaveCount(1)
  await drag(page, page.getByRole('list', { name: second, exact: true }).locator('.ed-token'), panel(page).getByRole('heading', { name: 'Edit report' }))
  await expect(page.getByRole('list', { name: second, exact: true }).locator('.ed-token')).toHaveCount(0)
  await expect(said(page)).toHaveText(`${board.names[0]} removed from ${second}.`)
  await page.getByRole('button', { name: 'Reset all' }).click()
})

test('data tiles: copied onto a board row with their x/n, a duplicate refused, reordered in their list and kept in print', async ({ page }) => {
  await start(page, { width: 1440, height: 1400 })
  await boardAfterFirst(page)
  const row = page.locator('.ed-tokens').first()
  const kind = (await row.getAttribute('data-kind'))!
  const grab = page.locator(`.rp-cover .ed-grab[data-kind="${kind}"]`).first()
  const name = (await grab.getAttribute('data-name'))!
  await drag(page, grab, row)
  const token = row.locator('.ed-token', { hasText: name })
  await expect(token).toHaveCount(1)
  await expect(token.locator('.ed-badge')).toHaveText(/^\d+\/\d+ \w+$/)
  await drag(page, grab, row)
  await expect(said(page)).toContainText('Cannot move there')
  await expect(token).toHaveCount(1)
  // reorder: the second tile of the first list onto the first
  const list = page.locator('.rp-cover .rp-grid').first()
  const names = () => list.locator('.ed-grab').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')))
  const before = await names()
  await drag(page, list.locator('.ed-grab').nth(1), list.locator('.rp-tile').first())
  await expect.poll(names).toEqual([before[1], before[0], ...before.slice(2)])
  // without dragging: a click on a grip moves the tile one place earlier, and back
  await list.locator('.ed-grab').nth(1).click()
  await expect.poll(names).toEqual(before)
  await list.locator('.ed-grab').nth(1).click()
  await expect.poll(names).toEqual([before[1], before[0], ...before.slice(2)])
  await page.reload()
  await page.getByRole('button', { name: 'Edit report' }).click()
  await expect.poll(names).toEqual([before[1], before[0], ...before.slice(2)])
  await page.getByRole('button', { name: 'Done editing' }).click()
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('.ed-grab')).toHaveCount(0)
  await expect(list.locator('.rp-tile').first()).toContainText(before[1]!.replace(/^Drag /, ''))
  await expect(page.locator('.ed-badge').first()).toBeVisible()
  await page.emulateMedia({ media: 'screen' })
  await page.getByRole('button', { name: 'Edit report' }).click()
  await page.getByRole('button', { name: 'Reset all' }).click()
})

test('pool tray: search finds a name, a pointer drag drops it on a row', async ({ page }) => {
  await start(page, { width: 1440, height: 1400 })
  await boardAfterFirst(page)
  const tray = panel(page).getByRole('region', { name: /to drag$/ })
  const item = tray.locator('.ed-tray-item').first()
  const name = (await item.getAttribute('aria-label'))!
  await tray.getByRole('searchbox').fill(name.slice(0, 3))
  await expect(tray.getByRole('button', { name, exact: true })).toBeVisible()
  const row = page.locator('.ed-tokens[data-kind="entity"]').first()
  await drag(page, tray.getByRole('button', { name, exact: true }), row)
  await expect(row.locator('.ed-token', { hasText: name })).toHaveCount(1)
  await expect(said(page)).toContainText(name)
  await page.getByRole('button', { name: 'Reset all' }).click()
})

test('sections: dragged by the grip with the mouse and the keyboard, the arrows stay', async ({ page }) => {
  await start(page)
  const cover = panel(page).getByRole('region', { name: 'Cover page' })
  const titles = () => cover.locator('.ed-title > span:first-of-type').allTextContents()
  const [a, b] = await titles()
  await drag(page, cover.getByRole('button', { name: `Drag ${b}` }), cover.locator('.ed-row').first())
  await expect.poll(titles).toEqual(expect.arrayContaining([b, a]))
  expect((await titles()).slice(0, 2)).toEqual([b, a])
  await cover.getByRole('button', { name: `Drag ${b}` }).focus()
  await key(page, 'Space', `${b} is over ${b}.`)
  await key(page, 'ArrowDown', `${b} is over ${a}.`)
  await page.keyboard.press('Space')
  await expect.poll(async () => (await titles()).slice(0, 2)).toEqual([a, b])
  await expect(said(page)).toContainText(b)
  await expect(cover.getByRole('button', { name: `Move ${a} down` })).toBeVisible()
  await page.getByRole('button', { name: 'Reset all' }).click()
})

test.describe('touch at 390 px', () => {
  test.use({ hasTouch: true })
  test('a finger moves a name between rows; the keyboard still works', async ({ page }) => {
    await start(page, VIEWPORTS[1])
    await panel(page).getByRole('button', { name: board.button }).click()
    const [first, second] = board.rows
    const add = page.getByRole('combobox', { name: `Add to ${first}`, exact: true })
    await add.fill(board.names[0])
    await add.press('Enter')
    const one = page.getByRole('list', { name: first, exact: true })
    const two = page.getByRole('list', { name: second, exact: true })
    await touchDrag(page, one.locator('.ed-token'), two)
    await expect(two.locator('.ed-token')).toHaveText([board.names[0]])
    await expect(one.locator('.ed-token')).toHaveCount(0)
    await two.locator('.ed-token').focus()
    await key(page, 'Space', `${board.names[0]} is over ${second}, place 1.`)
    await key(page, 'ArrowUp', `${board.names[0]} is over ${first}.`)
    await page.keyboard.press('Space')
    await expect(one.locator('.ed-token')).toHaveText([board.names[0]])
    const box = (await one.locator('.ed-token').boundingBox())!
    expect(box.x + box.width).toBeLessThanOrEqual(390)
    await page.getByRole('button', { name: 'Reset all' }).click()
  })
})

test('map block: an icon dropped on the minimap sits where it lands, arrows nudge it, Delete removes it', async ({ page }) => {
  await start(page, { width: 1440, height: 1400 })
  const mapButton = panel(page).getByRole('button', { name: 'Map', exact: true })
  test.skip((await mapButton.count()) === 0, 'this app has no map blocks')
  await mapButton.click()
  await page.getByRole('button', { name: /^Map:/ }).last().click()
  await page.getByRole('option').nth(1).click()
  const mini = page.locator('.ed-mini').last()
  const item = panel(page).locator('.ed-tray-item').first()
  const name = (await item.getAttribute('aria-label'))!
  await drag(page, item, mini, { x: 0.25, y: 0.75 })
  const pin = mini.getByRole('button', { name: `${name} on the map` })
  await expect(pin).toHaveCount(1)
  const left = () => pin.evaluate((el) => parseFloat((el as HTMLElement).style.left))
  expect(await left()).toBeCloseTo(25, -1)
  await pin.focus()
  await page.keyboard.press('ArrowRight')
  await expect.poll(left).toBeGreaterThan(26)
  await page.keyboard.press('Delete')
  await expect(pin).toHaveCount(0)
  await expect.poll(() => page.evaluate(() => document.activeElement !== document.body)).toBe(true)
  // without dragging: tap an icon in the tray, then tap the map
  await item.click()
  await expect(item).toHaveAttribute('aria-pressed', 'true')
  await mini.click({ position: { x: 20, y: 20 } })
  await expect(mini.getByRole('button', { name: `${name} on the map` })).toHaveCount(1)
  await expect(item).toHaveAttribute('aria-pressed', 'false')
  await page.getByRole('button', { name: 'Reset all' }).click()
})

test('a cover that grows past one printed page shows a warning; nothing moves by itself', async ({ page }) => {
  await start(page)
  await expect(panel(page).locator('.ed-overflow')).toHaveCount(0)
  const cover = panel(page).getByRole('region', { name: 'Cover page' })
  const last = (await cover.locator('.ed-title > span:first-of-type').last().textContent())!
  await panel(page).getByRole('button', { name: /^After:/ }).click()
  await page.getByRole('option', { name: last, exact: true }).click()
  await panel(page).getByRole('button', { name: 'Checklist' }).click()
  const add = page.getByRole('textbox', { name: 'New checklist item' })
  for (let i = 0; i < 40 && (await panel(page).locator('.ed-overflow').count()) === 0; i += 1) {
    await add.fill(`Point ${i}`)
    await add.press('Enter')
  }
  await expect(panel(page).locator('.ed-overflow')).toContainText('Cover page')
  await expect(cover.getByText('Checklist', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Reset all' }).click()
  await expect(panel(page).locator('.ed-overflow')).toHaveCount(0)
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
    expect(css).toContain('for this hackathon only, aggregates only')
    if (theme === 'dark') expect(css).toMatch(/@page \{\s*background: #/)
    else expect(css).not.toContain('background: #')
    // the chosen sheet survives a reload
    await page.emulateMedia({ media: 'screen' })
    await page.reload()
    await expect(page.locator('.paper')).toHaveAttribute('data-sheet', theme)
    await page.getByRole('button', { name: 'Light sheet' }).click()
  })
}
