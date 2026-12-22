import { test, expect } from './fixtures'
import { open, watch } from './helpers'
import { smoke, desktopDark } from './smoke'
import { APP } from './app'

desktopDark()

test('loads for Cloud9', async ({ page }) => {
  const errors = await smoke(page, `${APP.teamPath}/veto`, 'Maps')
  await expect(page.getByText(/Cloud9 .* bans .* first/).first()).toBeVisible()
  expect(errors).toEqual([])
})

test('season filter updates the URL and the page', async ({ page }) => {
  const errors = watch(page)
  await open(page, `${APP.teamPath}/veto`)
  await APP.filters[0].act(page)
  await expect(page).toHaveURL(/window=2025/)
  await expect(page.getByRole('button', { name: /^Edit season: / })).toContainText('Season 2025')
  expect(errors).toEqual([])
})

test('replays a past series against the veto order', async ({ page }) => {
  const errors = await smoke(page, `${APP.teamPath}/veto`, 'Maps')
  const steps = page.getByTestId('replay-steps')
  await expect(steps.getByText(/^It was /).first()).toBeVisible()
  await expect(steps.getByText(/^(Right|Wrong|No call)$/).first()).toBeVisible()
  expect(errors).toEqual([])
})
