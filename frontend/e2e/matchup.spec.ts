import { test, expect } from './fixtures'
import { smoke, useDesktopDark } from './smoke'
import { APP } from './app'

useDesktopDark()

test('loads for Cloud9 and offers the other teams', async ({ page }) => {
  const errors = await smoke(page, `${APP.teamPath}/matchup`, 'Head to head')
  await expect(page.getByRole('main').getByRole('button', { name: /Cloud9/ })).toHaveCount(0)
  await expect(page.getByRole('main').getByRole('button', { name: /Sentinels/ })).toBeVisible()
  expect(errors).toEqual([])
})

test('picking a team opens the comparison and the URL', async ({ page }) => {
  const errors = await smoke(page, `${APP.teamPath}/matchup`, 'Head to head')
  await page.getByRole('button', { name: /Sentinels/ }).click()
  await expect(page).toHaveURL(/vs=sentinels/)
  await expect(page.getByText('Past meetings').first()).toBeVisible()
  expect(errors).toEqual([])
})
