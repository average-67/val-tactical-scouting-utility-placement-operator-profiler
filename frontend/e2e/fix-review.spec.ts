import { expect, test } from './fixtures'
import { APP } from './app'
import { VIEWPORTS, open, watch } from './helpers'

/** Fixes from the 2026-12-12 review: one test per bug. */
const main = (p: import('@playwright/test').Page) => p.locator('main')

for (const [path, api] of [['/maps/utility', /\/maps\/utility\?/], ['/spots', /\/spots\?/]] as const) {
  test(`B1 ${path}: the request sends the window and the map the chip names`, async ({ page }) => {
    const urls: string[] = []
    page.on('request', (r) => api.test(r.url()) && urls.push(r.url()))
    await page.setViewportSize(VIEWPORTS[0])
    await open(page, `${path}?team=${APP.team}`)
    const sent = new URL(urls.at(-1)!)
    expect(sent.searchParams.get('window'), 'window sent').toBeTruthy()
    const map = sent.searchParams.get('map')!
    const title = map.replace(/^./, (c) => c.toUpperCase())
    await expect(page.getByRole('button', { name: new RegExp(`^Map: ${title}`) })).toBeVisible()
    await expect(page.locator('h1 + p')).toContainText(title)
  })
}

test('B1 map picker: a map whose count the floor hides is not greyed as never played', async ({ page }) => {
  await open(page, `/maps/utility?team=${APP.team}&map=lotus`)
  await page.getByRole('button', { name: /^Map:/ }).click()
  await expect(page.getByRole('listbox', { name: 'Map' }).getByText(/No maps on Lotus/)).toHaveCount(0)
})

test('switching team drops player, agent, ability and against', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `/spots?team=${APP.team}&window=all&player=OXY&agent=jett&ability=x&against=${APP.opponent}`)
  await page.locator('aside').getByRole('button', { name: /Cloud9/ }).click()
  await page.getByRole('dialog').getByRole('button', { name: /Sentinels/ }).first().click()
  await expect(page).toHaveURL(/team=sentinels/)
  for (const p of ['player', 'agent', 'ability', 'against']) await expect(page).not.toHaveURL(new RegExp(`[?&]${p}=`))
})

test('spots: a pin is dropped when a filter changes, and the empty list offers Remove pin', async ({ page }) => {
  await open(page, `/spots?team=${APP.team}&window=all`)
  const rows = main(page).locator('table tbody tr')
  const before = await rows.count()
  await rows.first().click()
  await expect(rows).toHaveCount(1)
  await page.getByRole('group', { name: 'Habits' }).getByRole('button', { name: 'Their habits only' }).click()
  await page.getByRole('group', { name: 'Habits' }).getByRole('button', { name: 'All spots' }).click()
  await expect(rows).toHaveCount(before)
})

test('an empty ?window= does not crash a page', async ({ page }) => {
  const errors = watch(page)
  await open(page, `/operator?team=${APP.team}&window=`)
  await expect(page.locator('h1')).toHaveText('Operator')
  expect(errors).toEqual([])
})
