import { expect, test } from './fixtures'
import { APP } from './app'
import { VIEWPORTS, open, openFilters } from './helpers'

const q = `team=${APP.team}`

test('Spots map: one tab stop, arrows and Home/End move between marks, names carry the side', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `/spots?${q}`)
  await page.getByRole('group', { name: 'Map view' }).getByRole('button', { name: 'Heat' }).click()
  const marks = page.getByRole('group', { name: /marks$/ }).locator('[data-mark]')
  await expect(marks.first()).toBeAttached()
  const count = await marks.count()
  await expect(page.locator('[data-mark][tabindex="0"]')).toHaveCount(1)
  await expect(marks.first()).toHaveAccessibleName(/, (attack|defence)/)
  await marks.first().focus()
  await expect(marks.first()).toBeFocused()
  await page.keyboard.press('End')
  await expect(marks.nth(count - 1)).toBeFocused()
  await page.keyboard.press('Home')
  await expect(marks.first()).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await expect(marks.first()).toBeFocused()
})

test('Spots map: Escape unpins the focused mark, and Alt or Ctrl with an arrow leaves focus alone', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `/spots?${q}`)
  await page.getByRole('group', { name: 'Map view' }).getByRole('button', { name: 'Heat' }).click()
  const marks = page.getByRole('group', { name: /marks$/ }).locator('[data-mark]')
  await marks.first().focus()
  await page.keyboard.press('Alt+ArrowRight')
  await page.keyboard.press('Control+ArrowRight')
  await expect(marks.first()).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(marks.first()).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('Escape')
  await expect(marks.first()).toHaveAttribute('aria-pressed', 'false')
})

test('Spots: a table row pins by keyboard with a 44 px target named after the ability', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `/spots?${q}`)
  const pin = page.getByRole('button', { name: /^Pin spot 1, / })
  const box = await pin.boundingBox()
  expect(box!.height).toBeGreaterThanOrEqual(44)
  expect(box!.width).toBeGreaterThanOrEqual(44)
  await pin.focus()
  await page.keyboard.press('Enter')
  await expect(pin).toHaveAttribute('aria-pressed', 'true')
})

test('Operator: a pin does not survive a map change', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `/operator?${q}&map=haven&window=all`)
  const mark = page.locator('[data-attn="operator-map"] [data-mark]').first()
  await mark.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByText('Pinned: click to unpin')).toBeVisible()
  const pick = async (name: string) => {
    await openFilters(page)
    await page.getByRole('button', { name: /^Map:/ }).click()
    await page.getByRole('listbox', { name: 'Map' }).getByRole('option', { name: new RegExp(`^${name}`) }).click()
    await page.keyboard.press('Escape')
  }
  await pick('Pearl')
  await expect(page).toHaveURL(/map=pearl/)
  await pick('Haven')
  await expect(page).toHaveURL(/map=haven/)
  await expect(page.locator('[data-attn="operator-map"] [data-mark]').first()).toBeAttached()
  await expect(page.getByText('Pinned: click to unpin')).toHaveCount(0)
})
