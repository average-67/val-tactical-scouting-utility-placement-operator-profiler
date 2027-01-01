import { APP } from '../../support/app'
import { expect, journeys, open, test } from '../../support/test'

test('Beat the forecast scores a call against ours, then asks for the next one', async ({
  page,
}) => {
  await open(page, APP.forecast.path)
  await APP.forecast.call(page)
  await expect(page.getByText('You said')).toBeVisible()
  await expect(page.getByRole('status').first()).toContainText(/[01]\/1/)
  await page.getByRole('button', { name: 'Next step' }).click()
  await expect(page.getByText(/Call 2(\/| of )/)).toBeVisible()
})

journeys(APP.forecast.more)
