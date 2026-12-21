import { test, expect } from './fixtures'
import { smoke, desktopDark } from './smoke'

desktopDark()

test('About loads', async ({ page }) => {
  const errors = await smoke(page, '/about', 'About')
  expect(errors).toEqual([])
})

test('Terms of service loads', async ({ page }) => {
  const errors = await smoke(page, '/terms', 'Terms of service')
  await expect(page.getByText(/Riot Games/).first()).toBeVisible()
  expect(errors).toEqual([])
})

test('Privacy loads', async ({ page }) => {
  const errors = await smoke(page, '/privacy', 'Privacy')
  expect(errors).toEqual([])
})
