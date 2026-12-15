import { expect, test } from './fixtures'
import { APP } from './app'
import { open } from './helpers'

test('B12 veto: the copy names the scouted team as first to ban, as the plan does', async ({
  page,
}) => {
  await open(page, `/teams/${APP.team}/veto?vs=${APP.opponent}`)
  await page.getByRole('button', { name: 'About: What order does the veto take?' }).click()
  const hint = page.getByRole('dialog')
  await expect(hint).toContainText('the scouted team bans first')
  await expect(hint).not.toContainText('your team bans first')
  const first = page.locator('[data-testid=veto-windows] + ol li').first()
  await expect(first).toContainText('Cloud9')
  await expect(first).toContainText('Ban')
})

test('veto: a team whose vetoes the data never recorded is told so, not that it has no games', async ({
  page,
}) => {
  await open(page, '/teams/made-in-brazil/veto')
  await expect(
    page.getByText("The data didn't record this team's map vetoes in this window."),
  ).toBeVisible()
  await expect(page.getByText('No games for this filter')).toHaveCount(0)
})
