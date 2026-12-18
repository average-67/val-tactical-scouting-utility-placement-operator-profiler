import { expect, test } from './fixtures'
import { APP } from './app'
import { VIEWPORTS, open, watch } from './helpers'

for (const viewport of VIEWPORTS) {
  test.describe(viewport.name, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize(viewport)
    })

    test('overview checks a past series against its known spots', async ({ page }) => {
      const errors = watch(page)
      await open(page, `/teams/${APP.team}/overview?window=all`)
      const review = page.locator('section', {
        has: page.getByRole('heading', { name: 'Did their known spots show up in a past series?' }),
      })
      const rows = review.locator('li[class*="border-t"]')
      await expect(rows).toHaveCount(5)
      await expect(rows.first()).toContainText(/\d+\/\d+ spots/)
      await rows.first().getByRole('button').click()
      await expect(rows.first().getByText(/known spots showed up|No spot was known/)).toBeVisible()
      await expect(
        rows
          .first()
          .getByTestId('review-lines')
          .getByText(/\d+\/\d+ rounds/)
          .first(),
      ).toBeVisible()
      await review.getByRole('button', { name: /^Show all matches \(\d+\)$/ }).click()
      expect(await rows.count()).toBeGreaterThan(5)
      expect(errors).toEqual([])
    })

    test('a team with no review gets a note, not an error', async ({ page }) => {
      await page.route(/\/api\/teams\/[^/]+\/review/, (route) =>
        route.fulfill({
          status: 404,
          json: {
            code: 'not_recorded',
            params: { team: APP.team, window: 'all', feature: 'review' },
          },
        }),
      )
      await open(page, `/teams/${APP.team}/overview?window=all`)
      const review = page.locator('section', {
        has: page.getByRole('heading', { name: 'Did their known spots show up in a past series?' }),
      })
      await expect(review.getByText('No past series with known spots to check.')).toBeVisible()
      await expect(review.getByRole('alert')).toHaveCount(0)
    })
  })
}
