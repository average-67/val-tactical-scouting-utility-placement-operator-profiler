import { test, expect } from './fixtures'
import { open, watch } from './helpers'
import { smoke, desktopDark } from './smoke'
import { APP, mapFilter } from './app'

desktopDark()

test('opens on every map, then shows who holds the gun on one', async ({ page }) => {
  const errors = await smoke(page, `${APP.teamPath}/operator`, 'Weapons')
  await expect(mapFilter(page)).toContainText('All')
  await APP.filters[1].act(page)
  await expect(page).toHaveURL(/map=haven/)
  await expect(page.getByRole('heading', { name: /^Their \w+ player$/ })).toBeVisible()
  await expect(
    page
      .getByRole('main')
      .getByText(/\d+(?: of |\/)\d+ (defence )?rounds/)
      .first(),
  ).toBeVisible()
  expect(errors).toEqual([])
})

test('another page starts without the filters of this one', async ({ page }) => {
  await open(page, `${APP.teamPath}/operator?map=haven&side=attacker&window=2025`)
  await expect(mapFilter(page)).toContainText('Haven')
  await page.getByRole('link', { name: /^Players/ }).click()
  await expect(page.getByRole('heading', { name: 'Players', exact: true })).toBeVisible()
  await expect(mapFilter(page)).toContainText('All')
  expect(new URL(page.url()).search).not.toMatch(/map|side|window=2025/)
})

test('season filter updates the URL and the page', async ({ page }) => {
  const errors = watch(page)
  await open(page, `${APP.teamPath}/operator`)
  await APP.filters[0].act(page)
  await expect(page).toHaveURL(/window=2025/)
  await expect(page.getByRole('button', { name: /^Edit games: / })).toContainText('Season 2025')
  expect(errors).toEqual([])
})

test('map filter updates the URL and the page', async ({ page }) => {
  const errors = watch(page)
  await open(page, `${APP.teamPath}/operator`)
  await APP.filters[1].act(page)
  await expect(page).toHaveURL(/map=haven/)
  await expect(mapFilter(page)).toContainText('Haven')
  expect(errors).toEqual([])
})
