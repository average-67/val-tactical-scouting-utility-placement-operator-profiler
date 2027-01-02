import { APP } from '../../support/app'
import { expect, journeys, open, test } from '../../support/test'

const opponent = new RegExp(APP.opponentName)

test('a team, then a proposed opponent, lead to the plan', async ({ page }) => {
  await open(page, '/teams')
  const first = page.getByRole('main').getByRole('list').last().getByRole('link').first()
  await expect(first).toContainText('Cloud9')
  await first.click()
  await expect(page).toHaveURL(new RegExp(`${APP.teamPath}/opponent`))
  await expect(
    page.getByRole('heading', { level: 1, name: 'Who does Cloud9 play next?' }),
  ).toBeVisible()
  await page.getByRole('main').getByRole('link', { name: opponent }).first().click()
  await expect(page).toHaveURL(new RegExp(`${APP.teamPath}(\\?|$)`))
  await expect(page.getByRole('heading', { level: 1, name: 'Scouting Cloud9' })).toBeVisible()
  await expect(page.getByText(`Plan of ${APP.opponentName} vs Cloud9`)).toBeVisible()
})

test('a team can be scouted without an opponent', async ({ page }) => {
  await open(page, `${APP.teamPath}/opponent`)
  await page.getByRole('link', { name: 'Skip, only scout Cloud9' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Scouting Cloud9' })).toBeVisible()
  const likely = page.getByRole('region', { name: 'Likely next opponents' })
  await expect(likely.getByRole('listitem')).toHaveCount(4)
  await likely.getByRole('listitem').first().getByRole('link').click()
  await expect(page).toHaveURL(/vs=/)
  await expect(page.getByText(/^Plan of .+ vs Cloud9/)).toBeVisible()
})

test('Head to head offers the other teams and opens the comparison', async ({ page }) => {
  await open(page, `${APP.teamPath}/matchup`)
  const others = page.getByRole('region', { name: 'Choose the other team' })
  await expect(others.getByRole('link', { name: /Cloud9/ })).toHaveCount(0)
  await others.getByRole('link', { name: opponent }).click()
  await expect(page).toHaveURL(new RegExp(`/matchup\\?vs=${APP.opponent}`))
  await expect(page.getByText('Past meetings').first()).toBeVisible()
})

test('the Match report asks for the next opponent', async ({ page }) => {
  await open(page, `${APP.teamPath}/report`)
  await page.getByRole('link', { name: 'Choose the next opponent' }).click()
  await page.getByRole('main').getByRole('link', { name: opponent }).first().click()
  await expect(page).toHaveURL(new RegExp(`vs=${APP.opponent}`))
  await expect(
    page.getByRole('heading', { level: 1, name: `Cloud9 vs ${APP.opponentName}` }),
  ).toBeVisible()
})

test('the Match report prints', async ({ page }) => {
  await open(page, `${APP.teamPath}/report?vs=${APP.opponent}`)
  await page.emulateMedia({ media: 'print' })
  await expect(page.getByRole('heading', { level: 2, name: 'Cloud9', exact: true })).toBeVisible()
})

test('the keyboard can skip the menu', async ({ page }) => {
  await open(page, APP.teamPath)
  await page.keyboard.press('Tab')
  const skip = page.getByRole('link', { name: 'Skip to the page' })
  await expect(skip).toBeFocused()
  await expect(skip).toBeInViewport()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('main')).toBeFocused()
})

test('a link to a tested call opens at its row', async ({ page }) => {
  await open(page, '/accuracy#win_estimate')
  await expect(page.locator('#win_estimate')).toBeInViewport()
})

journeys(APP.navigation)
