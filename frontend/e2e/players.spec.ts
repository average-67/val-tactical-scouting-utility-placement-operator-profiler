import { test, expect } from './fixtures'
import { open, watch } from './helpers'
import { smoke, useDesktopDark } from './smoke'
import { APP } from './app'

useDesktopDark()

test('loads for Cloud9', async ({ page }) => {
  const errors = await smoke(page, `${APP.teamPath}/players`, 'Players')
  await expect(page.getByRole('main').getByText('v1c').first()).toBeVisible()
  await expect(
    page
      .getByRole('main')
      .getByText(/\d+ of \d+ maps/)
      .first(),
  ).toBeVisible()
  expect(errors).toEqual([])
})

test('season filter updates the URL and the page', async ({ page }) => {
  const errors = watch(page)
  await open(page, `${APP.teamPath}/players`)
  await APP.filters[0].act(page)
  await expect(page).toHaveURL(/window=2025/)
  await expect(page.getByRole('button', { name: /^Edit season: / })).toContainText('Season 2025')
  expect(errors).toEqual([])
})

test('map filter updates the URL and the page', async ({ page }) => {
  const errors = watch(page)
  await open(page, `${APP.teamPath}/players`)
  await APP.filters[1].act(page)
  await expect(page).toHaveURL(/map=/)
  await expect(page.getByRole('button', { name: /^Edit map: / })).not.toContainText('All maps')
  expect(errors).toEqual([])
})
