import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { APP } from './app'
import { VIEWPORTS, open } from './helpers'

/** Part B: click a value to filter by it, the Utility table and casts line, empty states, the veto windows. */

const main = (p: Page) => p.locator('main')
const chips = (p: Page) => p.getByRole('list', { name: 'Active filters' })

test.beforeEach(async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
})

test('click to filter: a Utility ability row sets ?ability and shows the chip', async ({ page }) => {
  await open(page, `/maps/utility?team=${APP.team}&window=all`)
  const row = main(page).getByRole('table').first().getByRole('button', { name: /^Filter by / }).first()
  const name = (await row.getAttribute('aria-label'))!.replace('Filter by ', '')
  await row.focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/[?&]ability=/)
  await expect(chips(page)).toContainText(`Ability: ${name}`)
})

test('click to filter: the Operator attack bar sets ?side=attacker and shows the chip', async ({ page }) => {
  await open(page, `/operator?team=${APP.team}&window=all`)
  await main(page).getByRole('button', { name: /^Filter by Attack/ }).click()
  await expect(page).toHaveURL(/[?&]side=attacker/)
  await expect(chips(page)).toContainText('Side: Attack')
})

test('click to filter: a Players agent and a player name set ?agent and ?player with chips', async ({ page }) => {
  await open(page, `/players?team=${APP.team}&window=all`)
  const agent = main(page).getByRole('button', { name: /^Filter by / }).nth(1)
  const label = (await agent.getAttribute('aria-label'))!.replace('Filter by ', '')
  await agent.click()
  await expect(page).toHaveURL(/[?&]agent=/)
  await expect(chips(page)).toContainText(new RegExp(`Agent: ${label}`, 'i'))
  const player = main(page).getByRole('button', { name: /^Filter by / }).first()
  const who = (await player.getAttribute('aria-label'))!.replace('Filter by ', '')
  await player.click()
  await expect(page).toHaveURL(/[?&]player=/)
  await expect(chips(page)).toContainText(`Player: ${who}`)
})

test('click to filter: a Spots agent icon sets ?agent', async ({ page }) => {
  await open(page, `/spots?team=${APP.team}&window=all`)
  await main(page).getByRole('button', { name: /^Filter by / }).first().click()
  await expect(page).toHaveURL(/[?&]agent=/)
  await expect(chips(page)).toContainText(/Agent: /)
})

test('utility table: player under the ability, no "By" column, numbers in their own cells, casts drawn of total', async ({ page }) => {
  await open(page, `/maps/utility?team=${APP.team}&window=all`)
  const table = main(page).locator('table').first()
  expect(await table.locator('th').allInnerTexts()).not.toContain('By')
  // a gap before every numeric cell, so "51% 146/289" never runs into the next column
  const pads = await table.locator('tbody tr td:not(:first-child)').evaluateAll((tds) => tds.map((td) => parseFloat(getComputedStyle(td).paddingLeft)))
  expect(pads.length).toBeGreaterThan(0)
  expect(Math.min(...pads)).toBeGreaterThanOrEqual(8)
  await expect(main(page)).toContainText(/\d+ of \d+ casts drawn on the map\./)
  // each numeric cell keeps its x/n inside its own box: no cell's text spills into the next
  const spill = await table.locator('tbody tr td').evaluateAll((tds) => tds.filter((td) => td.scrollWidth > td.clientWidth + 1).length)
  expect(spill).toBe(0)
})

test('utility map: a selected ability with no cell shows the empty card with Remove', async ({ page }) => {
  await open(page, `/maps/utility?team=${APP.team}&window=all&ability=no-such-ability`)
  const card = main(page).getByRole('status').filter({ hasText: /^No .+ cell to draw/ })
  await expect(card).toContainText('A cell needs 8 casts to show')
  await card.getByRole('button', { name: /^Remove Ability/ }).click()
  await expect(page).not.toHaveURL(/ability=/)
})

test('spots: filters that leave no spot show the empty card and a Remove button', async ({ page }) => {
  await open(page, `/spots?team=${APP.team}&window=all&agent=nosuchagent`)
  const card = main(page).getByRole('status').filter({ hasText: 'No spot for these filters' })
  await expect(card).toContainText(/\d+ spots on [A-Z]/)
  await card.getByRole('button', { name: /^Remove Agent/ }).click()
  await expect(page).not.toHaveURL(/agent=/)
})

test('spots and habits: an empty answer shows one card, never a verdict', async ({ page }) => {
  await page.route(/\/api\/teams\/[^/]+\/spots/, async (r) => {
    const res = await r.fetch()
    await r.fulfill({ response: res, json: { ...(await res.json()), spots: [] } })
  })
  await open(page, `/spots?team=${APP.team}&window=all`)
  await expect(main(page).getByRole('status').filter({ hasText: /^No repeated spot on / })).toBeVisible()
  await expect(main(page).locator('section[data-attn=verdict]')).toHaveCount(0)
  await page.route(/\/api\/teams\/[^/]+\/habits/, async (r) => {
    const res = await r.fetch()
    const body = await res.json()
    const none = { x: 0, n: 0, unit: 'rounds', hidden: false, low: null, high: null, thin: true }
    await r.fulfill({ response: res, json: { ...body, habits: body.habits.map((h: object) => ({ ...h, rate: none })) } })
  })
  await open(page, `/habits?team=${APP.team}&window=all&map=lotus`)
  const card = main(page).getByRole('status').filter({ hasText: 'No habit to show on Lotus' })
  await expect(card.getByRole('button', { name: 'Remove Map: Lotus' })).toBeVisible()
})

test('head to head: Last N greys every team in the grid with its reason', async ({ page }) => {
  await open(page, `/matchup?team=${APP.team}&window=last-10`)
  const grid = page.getByRole('region', { name: 'Pick the opponent' })
  const first = grid.locator('button[aria-disabled=true]').first()
  await expect(first).toContainText('Not with Last N maps')
})

test('map veto: the order names the window each team was read in', async ({ page }) => {
  await open(page, `/veto?team=${APP.team}&opponent=fnatic`)
  await expect(page.getByTestId('veto-windows')).toContainText(/Read in each team's own window: Cloud9, .+; Fnatic, .+\./)
})
