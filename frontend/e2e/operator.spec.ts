import { expect, test } from './fixtures'
import { APP } from './app'
import { VIEWPORTS, open } from './helpers'

const q = `team=${APP.team}`

test('Operator weapon switch: weapons with images, thin weapons greyed with a reason', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `/operator?${q}`)
  const group = page.getByRole('group', { name: 'Weapon' })
  for (const w of ['Operator', 'Outlaw', 'Marshal', 'Odin', 'Judge']) await expect(group.getByRole('button', { name: w })).toBeVisible()
  await expect(group.getByRole('img', { name: 'Odin' })).toBeHidden()
  const odin = group.getByRole('button', { name: 'Odin' })
  await expect(odin).toHaveAttribute('aria-disabled', 'true')
  await expect(odin).toHaveAttribute('title', /^Too few Odin rounds for .+ in this window$/)
  await odin.click({ force: true })
  await expect(page).not.toHaveURL(/weapon=/)
})

test('a thin weapon in the URL shows one empty state with a way back, not the page', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `/operator?${q}&weapon=odin`)
  const empty = page.getByRole('region', { name: 'No Odin data' })
  await expect(empty).toContainText(/Too few Odin rounds for .+/)
  await expect(empty).toContainText(/\d+\/\d+ rounds/)
  await expect(page.getByText('Who holds it?')).toHaveCount(0)
  await empty.getByRole('button', { name: /^Show the / }).click()
  await expect(page).not.toHaveURL(/weapon=odin/)
  await expect(page.getByText('Who holds it?')).toBeVisible()
})
