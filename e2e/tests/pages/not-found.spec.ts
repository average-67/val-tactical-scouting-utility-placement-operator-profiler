import { expect, open, test } from '../../support/test'

test('an unknown address shows the 404 page, and Start leads out of it', async ({ page }) => {
  await open(page, '/nope')
  await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible()
  const start = page.getByRole('main').getByRole('link', { name: 'Start' })
  await expect(start).toHaveAttribute('href', '/')
  await start.click()
  await expect(page).toHaveURL(/\/teams$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Who do you want to scout?' })).toBeVisible()
})

test.describe('unknown team', () => {
  test.use({ allowErrors: true })

  test('an unknown team shows a message', async ({ page }) => {
    await open(page, '/teams/not-a-team')
    await expect(page.getByRole('heading', { level: 1, name: 'Team not found' })).toBeVisible()
  })
})
