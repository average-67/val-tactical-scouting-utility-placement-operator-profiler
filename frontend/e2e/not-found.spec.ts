import { test, expect } from './fixtures'
import { watch } from './helpers'
import { useDesktopDark } from './smoke'

useDesktopDark()

test('an unknown address shows the 404 page', async ({ page }) => {
  const errors = watch(page)
  await page.goto('/nope')
  await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Start' })).toBeVisible()
  expect(errors).toEqual([])
})
