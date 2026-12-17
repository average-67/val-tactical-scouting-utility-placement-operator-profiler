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
      const picks = review.getByRole('button', { name: / vs / })
      await expect(picks.first()).toHaveAttribute('aria-pressed', 'true')
      await expect(review.getByText(/known spots showed up|No spot was known/)).toBeVisible()
      await expect(
        review
          .getByTestId('review-lines')
          .getByText(/\d+\/\d+ rounds/)
          .first(),
      ).toBeVisible()
      await picks.nth(1).click()
      await expect(picks.nth(1)).toHaveAttribute('aria-pressed', 'true')
      await expect(review.getByText(/known spots showed up|No spot was known/)).toBeVisible()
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
