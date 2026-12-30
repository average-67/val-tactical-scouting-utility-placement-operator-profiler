import { test, expect } from './fixtures'
import { open, watch } from './helpers'
import { smoke, desktopDark } from './smoke'
import { APP } from './app'

desktopDark()

test('loads for Cloud9 and offers the other teams', async ({ page }) => {
  const errors = await smoke(page, `${APP.teamPath}/matchup`, 'Head to head')
  await expect(
    page
      .getByRole('region', { name: 'Choose the other team' })
      .getByRole('link', { name: /Cloud9/ }),
  ).toHaveCount(0)
  await expect(
    page
      .getByRole('region', { name: 'Choose the other team' })
      .getByRole('link', { name: /Sentinels/ }),
  ).toBeVisible()
  expect(errors).toEqual([])
})

test('picking a team opens the comparison and the URL', async ({ page }) => {
  const errors = await smoke(page, `${APP.teamPath}/matchup`, 'Head to head')
  await page
    .getByRole('region', { name: 'Choose the other team' })
    .getByRole('link', { name: /Sentinels/ })
    .click()
  await expect(page).toHaveURL(/vs=sentinels/)
  await expect(page.getByText('Past meetings').first()).toBeVisible()
  expect(errors).toEqual([])
})

test('plays a veto step by step, and the address keeps it', async ({ page }) => {
  const errors = watch(page)
  await open(page, `${APP.teamPath}/matchup?vs=sentinels`)
  const maps = page.getByRole('button', { name: /^(Ban|Pick) \w+(,|$)/ })
  await expect(page.getByText('Cloud9 bans a map')).toBeVisible()
  // the maps in play change with the season of the data
  const pool = (await maps.evaluateAll((all) => all.map((b) => b.getAttribute('aria-label')))).map(
    (label) => label?.match(/^Ban (\w+)/)?.[1] ?? '',
  )
  expect(pool).toHaveLength(7)
  const take = (map: string) =>
    page.getByRole('button', { name: new RegExp(`^(Ban|Pick) ${map}(,|$)`) }).click()
  await take(pool[0])
  await expect(page.getByText('Sentinels bans a map')).toBeVisible()
  await take(pool[1])
  await expect(page.getByText('Cloud9 picks a map')).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page).toHaveURL(new RegExp(`gone=${pool[0].toLowerCase()}(&|$)`))
  for (const map of pool.slice(1, 6)) await take(map)
  await expect(page.getByText(`They play ${pool[2]}, ${pool[3]} and ${pool[6]}`)).toBeVisible()
  await page
    .getByRole('radio', { name: 'Sentinels' })
    .or(page.getByRole('button', { name: 'Sentinels', exact: true }))
    .first()
    .click()
  await expect(page.getByText('Sentinels bans a map')).toBeVisible()
  await expect(page).toHaveURL(/first=opponent/)
  expect(errors).toEqual([])
})
