import { expect, test } from './fixtures'
import { APP } from './app'
import { open } from './helpers'

test('veto: protect and replay show their counts as x/n', async ({ page }) => {
  await open(page, `/teams/${APP.opponent}/veto?vs=${APP.team}`)
  const protect = page.getByTestId('protect-rows')
  await expect(protect).toBeVisible()
  await expect(protect).toContainText(/\d+\/\d+ series/)
  const steps = page.getByTestId('replay-steps')
  await expect(steps).toBeVisible()
  await expect(steps.getByRole('listitem')).toHaveCount(5)
  await expect(steps).toContainText(/\d+\/\d+/)
})

test('veto: without your team both widgets ask for it', async ({ page }) => {
  await open(page, `/teams/${APP.team}/veto?solo=true`)
  await expect(page.getByText('Pick your team to see which of its maps')).toBeVisible()
  await expect(page.getByText('Pick your team to replay one of its series.')).toBeVisible()
})
