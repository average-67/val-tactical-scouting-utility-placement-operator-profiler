import { test, expect } from './fixtures'
import { open, watch } from './helpers'
import { smoke, desktopDark } from './smoke'

desktopDark()

test('loads with the record', async ({ page }) => {
  const errors = await smoke(page, '/accuracy', 'Accuracy')
  await expect(page.getByText(/\d+ of \d+ calls did better than a guess/).first()).toBeVisible()
  expect(errors).toEqual([])
})

test('rows list the tested calls', async ({ page }) => {
  const errors = watch(page)
  await open(page, '/accuracy')
  await expect(page.getByText(/^Veto order/).first()).toBeVisible()
  expect(errors).toEqual([])
})
