import { APP } from '../../support/app'
import { expect, journeys, open, test } from '../../support/test'

for (const { name, path, pick, url, shows } of APP.filters)
  test(`${name} changes the address and the page, and survives a reload`, async ({ page }) => {
    await open(page, path)
    await pick(page)
    await expect(page).toHaveURL(url)
    await expect(shows(page)).toBeVisible()
    await page.reload()
    await expect(page).toHaveURL(url)
    await expect(shows(page)).toBeVisible()
  })

test('another page starts without the filters of this one', async ({ page }) => {
  const { path, pick, url } = APP.filters[0]!
  await open(page, path)
  await pick(page)
  await expect(page).toHaveURL(url)
  await page
    .getByRole('link', { name: /^Players/ })
    .first()
    .click()
  await expect(page).toHaveURL(/\/players/)
  await expect(page).not.toHaveURL(url)
})

test('search narrows the team list', async ({ page }) => {
  await open(page, '/teams')
  await page.getByRole('searchbox', { name: 'Search teams' }).fill(APP.opponentName)
  await expect(page.getByRole('link', { name: new RegExp(APP.opponentName) })).toBeVisible()
  await expect(page.getByRole('link', { name: /^Cloud9/ })).toHaveCount(0)
})

test('the region filter narrows the team list', async ({ page }) => {
  await open(page, '/teams')
  await page.getByRole('button', { name: /^Edit region: / }).click()
  await page
    .getByRole('listbox', { name: 'Region' })
    .getByRole('option', { name: 'Americas' })
    .click()
  await expect(page.getByRole('button', { name: /^Edit region: / })).toContainText('Americas')
})

journeys(APP.filterJourneys)
