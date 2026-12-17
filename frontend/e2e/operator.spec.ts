import { expect, test } from './fixtures'
import { APP } from './app'
import { VIEWPORTS, open, openFilters } from './helpers'

test('Operator weapon switch: weapons with images, thin weapons greyed with a reason', async ({
  page,
}) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `/teams/${APP.team}/operator`)
  const group = page.getByRole('group', { name: 'Weapon' })
  for (const w of ['Operator', 'Outlaw', 'Marshal', 'Odin', 'Judge'])
    await expect(group.getByRole('button', { name: w })).toBeVisible()
  await expect(group.getByRole('img', { name: 'Odin' })).toBeHidden()
  const odin = group.getByRole('button', { name: 'Odin' })
  await expect(odin).toHaveAttribute('aria-disabled', 'true')
  await expect(group.getByText(/Odin.*: Held in .+; 8\+ needed/)).toBeVisible()
  await expect(odin).toHaveAttribute('aria-describedby', 'flt-weapon-why')
  await odin.click({ force: true })
  await expect(page).not.toHaveURL(/weapon=/)
})

test('a thin weapon in the URL shows one empty state with a way back, not the page', async ({
  page,
}) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `/teams/${APP.team}/operator?weapon=odin`)
  const empty = page.getByRole('region', { name: 'No Odin data' })
  await expect(empty).toContainText(/Too few Odin rounds for .+/)
  await expect(empty).toContainText(/Held in (\d+\/\d+ rounds|too few rounds to publish)/)
  await expect(page.getByText('Who holds it?')).toHaveCount(0)
  await empty.getByRole('button', { name: /^Show the / }).click()
  await expect(page).not.toHaveURL(/weapon=odin/)
  await expect(page.getByText('Who holds it?')).toBeVisible()
})

test('a cut that leaves too few rounds names the opponent and a button removes it', async ({
  page,
}) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `/teams/${APP.team}/operator?window=all&weapon=odin&against=${APP.opponent}`)
  const empty = page.getByRole('region', { name: /^No .+ data$/ })
  await expect(empty).toContainText(/Held in (\d+\/\d+ rounds|too few rounds to publish) against /)
  await empty.getByRole('button', { name: /^Remove Against: / }).click()
  await expect(page).not.toHaveURL(/against=/)
})

test('maps with no games in the window are greyed with a reason as text', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `/teams/${APP.team}/habits`)
  const panel = await openFilters(page)
  await panel.getByRole('button', { name: /^Map:/ }).click()
  const list = page.getByRole('listbox', { name: 'Map' })
  const off = list.locator('[role=option][aria-disabled=true]').first()
  await expect(off).toBeVisible()
  await expect(off).toContainText(/No maps on .+ in /)
})
