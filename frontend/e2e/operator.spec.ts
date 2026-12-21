import { test, expect } from './fixtures'
import { open, watch } from './helpers'
import { smoke, desktopDark } from './smoke'
import { APP } from './app'

// Known warning, fixed on another branch; drop this filter when it merges.
desktopDark()

test('loads for Cloud9', async ({ page }) => {
  const errors = await smoke(page, `${APP.teamPath}/operator`, 'Operator')
  await expect(page.getByText('Rounds won with the Operator')).toBeVisible()
  await expect(
    page
      .getByRole('main')
      .getByText(/\d+ of \d+ rounds/)
      .first(),
  ).toBeVisible()
  expect(errors).toEqual([])
})

test('season filter updates the URL and the page', async ({ page }) => {
  const errors = watch(page)
  await open(page, `${APP.teamPath}/operator`)
  await APP.filters[0].act(page)
  await expect(page).toHaveURL(/window=2025/)
  await expect(page.getByRole('button', { name: /^Edit season: / })).toContainText('Season 2025')
  expect(errors).toEqual([])
})

test('map filter updates the URL and the page', async ({ page }) => {
  const errors = watch(page)
  await open(page, `${APP.teamPath}/operator`)
  await APP.filters[1].act(page)
  await expect(page).toHaveURL(/map=/)
  await expect(page.getByRole('button', { name: /^Edit map: / })).not.toContainText('All maps')
  expect(errors).toEqual([])
})
