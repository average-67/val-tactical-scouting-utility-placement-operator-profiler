import { test, expect } from './fixtures'
import { open, percentsWithoutSample, watch } from './helpers'
import { useDesktopDark } from './smoke'
import { APP } from './app'

useDesktopDark()

const expected = (e: string) =>
  e.includes('status of 404') || /^api 404: GET \/api\/teams\/cloud9\/maps\/operator$/.test(e)

test('loads for Cloud9 without an opponent', async ({ page }) => {
  const errors = watch(page)
  await open(page, `${APP.teamPath}/report`)
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
  expect(await percentsWithoutSample(page, APP.percentAllowlist)).toEqual([])
  await expect(page.getByRole('button', { name: 'Choose opponent' })).toBeVisible()
  expect(errors.filter((e) => !expected(e))).toEqual([])
})

test('opponent picker sets the opponent', async ({ page }) => {
  const errors = watch(page)
  await open(page, `${APP.teamPath}/report`)
  await page.getByRole('button', { name: /Choose opponent/ }).click()
  await page.getByRole('option', { name: /Sentinels/ }).click()
  await expect(page).toHaveURL(/vs=sentinels/)
  await expect(page.getByRole('heading', { level: 1, name: 'Cloud9 vs Sentinels' })).toBeVisible()
  expect(errors.filter((e) => !expected(e))).toEqual([])
})

test('prints without errors', async ({ page }) => {
  const errors = watch(page)
  await open(page, `${APP.teamPath}/report?vs=sentinels`)
  await page.emulateMedia({ media: 'print' })
  await expect(page.getByRole('heading', { level: 1, name: 'Cloud9', exact: true })).toBeVisible()
  await page.emulateMedia({ media: 'screen' })
  expect(errors.filter((e) => !expected(e))).toEqual([])
})
