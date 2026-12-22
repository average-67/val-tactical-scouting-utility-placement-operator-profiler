import { test, expect } from './fixtures'
import { open, watch } from './helpers'
import { smoke, desktopDark } from './smoke'
import { APP } from './app'

desktopDark()

test('loads for Cloud9', async ({ page }) => {
  const errors = await smoke(page, `${APP.teamPath}/habits`, 'Habits')
  await expect(page.getByText('How do they differ from the league?').first()).toBeVisible()
  expect(errors).toEqual([])
})

test('season filter updates the URL and the page', async ({ page }) => {
  const errors = watch(page)
  await open(page, `${APP.teamPath}/habits`)
  await APP.filters[0].act(page)
  await expect(page).toHaveURL(/window=2025/)
  await expect(page.getByRole('button', { name: /^Edit season: / })).toContainText('Season 2025')
  expect(errors).toEqual([])
})

test('map filter updates the URL and shows the comp', async ({ page }) => {
  const errors = watch(page)
  await open(page, `${APP.teamPath}/habits`)
  await APP.filters[1].act(page)
  await expect(page).toHaveURL(/map=haven/)
  await expect(page.getByText('Which agents do they field on Haven?').first()).toBeVisible()
  expect(errors).toEqual([])
})
