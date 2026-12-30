import { test, expect } from './fixtures'
import { smoke, desktopDark, phoneDark, noOverflow } from './smoke'
import { APP } from './app'

const PATH = `${APP.teamPath}/forecast?map=haven`

desktopDark()

test('Beat the forecast scores a call against ours, then asks for the next one', async ({
  page,
}) => {
  const errors = await smoke(page, PATH, 'Beat the forecast')
  await page
    .getByRole('list', { name: /^(Maps|Agents)$/ })
    .first()
    .locator('button:enabled')
    .first()
    .click()
  await page.getByRole('button', { name: /^Call / }).click()
  await expect(page.getByText('You said')).toBeVisible()
  await expect(page.getByRole('status').first()).toContainText(/[01]\/1/)
  await page.getByRole('button', { name: 'Next step' }).click()
  await expect(page.getByText(/Call 2 of/)).toBeVisible()
  expect(errors).toEqual([])
})

test('a mark on the map is checked against their usual spots', async ({ page }) => {
  const errors = await smoke(page, PATH, 'Beat the forecast')
  const map = page.getByRole('button', { name: /^Mark a place on Haven/ })
  await map.focus()
  await map.press('ArrowRight')
  await expect(page.getByText(/^Your mark: /)).toBeVisible()
  await map.press('Enter')
  await expect(page.getByText(/^You found [01]\/1/)).toBeVisible()
  expect(errors).toEqual([])
})

test.describe('phone', () => {
  phoneDark()

  test('Beat the forecast fits 390 px', async ({ page }) => {
    const errors = await smoke(page, PATH, 'Beat the forecast')
    await noOverflow(page)
    expect(errors).toEqual([])
  })
})
