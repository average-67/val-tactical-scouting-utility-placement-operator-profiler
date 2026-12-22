import { test, expect } from './fixtures'
import { open, watch } from './helpers'
import { smoke, desktopDark, phoneDark, noOverflow } from './smoke'

desktopDark()

test('teams list loads with Cloud9 first', async ({ page }) => {
  const errors = await smoke(page, '/teams', 'Choose the team to scout')
  await expect(
    page.getByRole('main').getByRole('list').last().getByRole('button').first(),
  ).toContainText('Cloud9')
  expect(errors).toEqual([])
})

test('search filters the team list', async ({ page }) => {
  const errors = watch(page)
  await open(page, '/teams')
  await page.getByRole('searchbox', { name: 'Search teams' }).fill('Sentinels')
  await expect(page.getByRole('button', { name: /Sentinels/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Cloud9/ })).toHaveCount(0)
  expect(errors).toEqual([])
})

test('region filter narrows the list', async ({ page }) => {
  const errors = watch(page)
  await open(page, '/teams')
  await page.getByRole('button', { name: /^Edit region: / }).click()
  await page
    .getByRole('listbox', { name: 'Region' })
    .getByRole('option', { name: 'Americas' })
    .click()
  await expect(page.getByRole('button', { name: /^Edit region: / })).toContainText('Americas')
  expect(errors).toEqual([])
})

test('a team opens its Start page', async ({ page }) => {
  const errors = watch(page)
  await open(page, '/teams')
  await page
    .getByRole('main')
    .getByRole('list')
    .last()
    .getByRole('button', { name: /^Cloud9/ })
    .click()
  await expect(page).toHaveURL(/\/teams\/cloud9(\?|$)/)
  await expect(page.getByRole('heading', { level: 1, name: 'Scouting Cloud9' })).toBeVisible()
  expect(errors).toEqual([])
})

test.describe('phone', () => {
  phoneDark()

  test('teams list fits 390 px', async ({ page }) => {
    const errors = await smoke(page, '/teams', 'Choose the team to scout')
    await noOverflow(page)
    expect(errors).toEqual([])
  })
})
