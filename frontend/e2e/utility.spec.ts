import { test, expect } from './fixtures'
import { open, watch } from './helpers'
import { smoke, useDesktopDark } from './smoke'
import { APP } from './app'

const KNOWN_DUPLICATE_KEY = 'Encountered two children with the same key'
// Known warning, fixed on another branch; drop this filter when it merges.
const unexpected = (errors: string[]) => errors.filter((e) => !e.includes(KNOWN_DUPLICATE_KEY))

useDesktopDark()

test('opens on the most played map with round detail', async ({ page }) => {
  const errors = await smoke(page, `${APP.teamPath}/utility`, 'Utility')
  await expect(page.getByRole('button', { name: /^Edit map: / })).toContainText('Lotus')
  await expect(
    page
      .getByRole('main')
      .getByText(/\d+\/\d+ rounds|\d+ of \d+ rounds/)
      .first(),
  ).toBeVisible()
  expect(unexpected(errors)).toEqual([])
})

test('season filter updates the URL and the page', async ({ page }) => {
  const errors = watch(page)
  await open(page, APP.mapPage)
  await APP.filters[0].act(page)
  await expect(page).toHaveURL(/window=2025/)
  await expect(page.getByRole('button', { name: /^Edit season: / })).toContainText('Season 2025')
  expect(unexpected(errors)).toEqual([])
})

test('map filter updates the URL and the page', async ({ page }) => {
  const errors = watch(page)
  await open(page, APP.mapPage)
  await APP.filters[1].act(page)
  await expect(page).toHaveURL(/map=/)
  await expect(page.getByRole('button', { name: /^Edit map: / })).not.toContainText('Lotus')
  expect(unexpected(errors)).toEqual([])
})
