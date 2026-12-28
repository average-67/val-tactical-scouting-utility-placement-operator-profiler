import { test, expect } from './fixtures'
import { open, watch } from './helpers'
import { smoke, desktopDark } from './smoke'
import { APP, sidebarMap } from './app'

desktopDark()

test('asks for a map, then shows who holds the gun', async ({ page }) => {
  const errors = await smoke(page, `${APP.teamPath}/operator`, 'Weapons')
  await page
    .getByRole('main')
    .getByRole('button', { name: /^Haven/ })
    .click()
  await expect(page).toHaveURL(/map=haven/)
  await expect(page.getByText('Rounds won with', { exact: true })).toBeVisible()
  await expect(
    page
      .getByRole('main')
      .getByText(/\d+(?: of |\/)\d+ (defence )?rounds/)
      .first(),
  ).toBeVisible()
  expect(errors).toEqual([])
})

test('all maps at once pass the same scans', async ({ page }) => {
  expect(await smoke(page, `${APP.teamPath}/operator?all=true`, 'Weapons')).toEqual([])
})

test('season filter updates the URL and the page', async ({ page }) => {
  const errors = watch(page)
  await open(page, `${APP.teamPath}/operator`)
  await APP.filters[0].act(page)
  await expect(page).toHaveURL(/window=2025/)
  await expect(page.getByRole('button', { name: /^Edit games: / })).toContainText('Season 2025')
  expect(errors).toEqual([])
})

test('map filter updates the URL and the page', async ({ page }) => {
  const errors = watch(page)
  await open(page, `${APP.teamPath}/operator`)
  await APP.filters[1].act(page)
  await expect(page).toHaveURL(/map=haven/)
  await expect(sidebarMap(page)).toContainText('on Haven')
  expect(errors).toEqual([])
})
