import { test, expect } from './fixtures'
import { open, watch } from './helpers'
import { smoke, desktopDark } from './smoke'

desktopDark()

test('loads with the record', async ({ page }) => {
  const errors = await smoke(page, '/accuracy', 'Accuracy')
  for (const name of [
    'How do we check a call?',
    'Which games did we use?',
    'What did we not test?',
  ])
    await expect(page.getByRole('heading', { level: 2, name })).toBeVisible()
  await expect(page.getByText(/\d+ of \d+ calls did better than a guess/).first()).toBeVisible()
  expect(errors).toEqual([])
})

test('rows list the tested calls', async ({ page }) => {
  const errors = watch(page)
  await open(page, '/accuracy')
  await expect(page.getByRole('heading', { level: 3, name: 'First ban of the veto' })).toBeVisible()
  expect(errors).toEqual([])
})

test('a link to a call opens at its row', async ({ page }) => {
  await page.goto('/accuracy#win_estimate')
  await expect(page.locator('#win_estimate')).toBeInViewport()
})
