import { test, expect } from './fixtures'
import { open, percentsWithoutSample, watch } from './helpers'
import { desktopDark } from './smoke'
import { APP } from './app'

desktopDark()

test('loads for Cloud9 without an opponent', async ({ page }) => {
  const errors = watch(page)
  await open(page, `${APP.teamPath}/report`)
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
  expect(await percentsWithoutSample(page, APP.percentAllowlist)).toEqual([])
  await expect(page.getByRole('link', { name: 'Choose the next opponent' })).toBeVisible()
  expect(errors).toEqual([])
})

test('opponent picker sets the opponent', async ({ page }) => {
  const errors = watch(page)
  await open(page, `${APP.teamPath}/report`)
  await page.getByRole('link', { name: 'Choose the next opponent' }).click()
  await page
    .getByRole('main')
    .getByRole('button', { name: /Sentinels/ })
    .click()
  await expect(page).toHaveURL(/vs=sentinels/)
  await expect(page.getByRole('heading', { level: 1, name: 'Cloud9 vs Sentinels' })).toBeVisible()
  expect(errors).toEqual([])
})

test('prints without errors', async ({ page }) => {
  const errors = watch(page)
  await open(page, `${APP.teamPath}/report?vs=sentinels`)
  await page.emulateMedia({ media: 'print' })
  await expect(page.getByRole('heading', { level: 1, name: 'Cloud9', exact: true })).toBeVisible()
  await page.emulateMedia({ media: 'screen' })
  expect(errors).toEqual([])
})

test('the paper can be dark, and stays so', async ({ page }) => {
  const errors = watch(page)
  await open(page, `${APP.teamPath}/report?vs=sentinels`)
  const paper = page.getByRole('article', { name: 'Match report' })
  await expect(paper).toHaveCSS('background-color', 'rgb(221, 224, 228)')
  await page.emulateMedia({ media: 'print' })
  await expect(paper).toHaveCSS('background-color', 'rgb(255, 255, 255)')
  await page.emulateMedia({ media: null })
  await page.getByRole('button', { name: 'Dark', exact: true }).click()
  await expect(paper).toHaveCSS('background-color', 'rgb(11, 11, 13)')
  await page.reload()
  await page.emulateMedia({ media: 'print' })
  await expect(paper).toHaveCSS('background-color', 'rgb(11, 11, 13)')
  await expect(page.getByRole('button', { name: 'Dark', exact: true })).toBeHidden()
  expect(errors).toEqual([])
})
