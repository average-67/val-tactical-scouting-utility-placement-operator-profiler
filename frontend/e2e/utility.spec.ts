import { test, expect } from './fixtures'
import { open, watch } from './helpers'
import { smoke, desktopDark } from './smoke'
import { APP, sidebarMap } from './app'

// Known warning, fixed on another branch; drop this filter when it merges.
desktopDark()

test('asks for a map, then shows round detail', async ({ page }) => {
  const errors = await smoke(page, `${APP.teamPath}/utility`, 'Utility')
  await page
    .getByRole('main')
    .getByRole('button', { name: /^Lotus/ })
    .click()
  await expect(page).toHaveURL(/map=lotus/)
  await expect(
    page
      .getByRole('main')
      .getByText(/\d+\/\d+ rounds|\d+ of \d+ rounds/)
      .first(),
  ).toBeVisible()
  expect(errors).toEqual([])
})

test('season filter updates the URL and the page', async ({ page }) => {
  const errors = watch(page)
  await open(page, APP.mapPage)
  await APP.filters[0].act(page)
  await expect(page).toHaveURL(/window=2025/)
  await expect(page.getByRole('button', { name: /^Edit season: / })).toContainText('Season 2025')
  expect(errors).toEqual([])
})

test('map filter updates the URL and the page', async ({ page }) => {
  const errors = watch(page)
  await open(page, APP.mapPage)
  await APP.filters[1].act(page)
  await expect(page).toHaveURL(/map=haven/)
  await expect(sidebarMap(page)).toContainText('on Haven')
  expect(errors).toEqual([])
})
