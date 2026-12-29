import { test, expect } from './fixtures'
import { open, watch } from './helpers'
import { smoke, desktopDark } from './smoke'
import { APP } from './app'

desktopDark()

test('loads for Cloud9', async ({ page }) => {
  const errors = await smoke(page, `${APP.teamPath}/veto`, 'Maps')
  await expect(
    page.getByRole('heading', { name: /^Which map do they (pick|ban first)\?/ }),
  ).toBeVisible()
  expect(errors).toEqual([])
})

test('season filter updates the URL and the page', async ({ page }) => {
  const errors = watch(page)
  await open(page, `${APP.teamPath}/veto`)
  await APP.filters[0].act(page)
  await expect(page).toHaveURL(/window=2025/)
  await expect(page.getByRole('button', { name: /^Edit games: / })).toContainText('Season 2025')
  expect(errors).toEqual([])
})

test('a last match opens its page, with our calls for its veto', async ({ page }) => {
  const errors = watch(page)
  await open(page, APP.teamPath)
  await page.locator('[data-tile=matches]').getByRole('link').last().click()
  await expect(page).toHaveURL(/\/match\?match=/)
  await page.getByRole('button', { name: 'What we called' }).click()
  await expect(page).toHaveURL(/tab=calls/)
  const steps = page.getByTestId('replay-steps')
  await expect(steps.getByLabel('Our names').first()).toBeVisible()
  await expect(steps.getByLabel(/^(right|wrong)$/).first()).toBeVisible()
  expect(errors).toEqual([])
})

test('plays a veto step by step, and the address keeps it', async ({ page }) => {
  const errors = watch(page)
  await open(page, `${APP.teamPath}/veto?vs=sentinels`)
  const take = (map: string) =>
    page.getByRole('button', { name: new RegExp(`^(Ban|Pick) ${map}(,|$)`) }).click()
  await expect(page.getByText('Cloud9 bans a map')).toBeVisible()
  await take('Ascent')
  await expect(page.getByText('Sentinels bans a map')).toBeVisible()
  await take('Breeze')
  await expect(page.getByText('Cloud9 picks a map')).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page).toHaveURL(/gone=ascent(&|$)/)
  for (const map of ['Breeze', 'Split', 'Lotus', 'Haven', 'Summit']) await take(map)
  await expect(page.getByText('They play Split, Lotus and Sunset.')).toBeVisible()
  await page
    .getByRole('radio', { name: 'Sentinels' })
    .or(page.getByRole('button', { name: 'Sentinels', exact: true }))
    .first()
    .click()
  await expect(page.getByText('Sentinels bans a map')).toBeVisible()
  await expect(page).toHaveURL(/first=opponent/)
  expect(errors).toEqual([])
})
