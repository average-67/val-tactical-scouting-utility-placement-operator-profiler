import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { APP } from './app'
import { VIEWPORTS, filterBar, open } from './helpers'

const main = (p: Page) => p.locator('main')

test.beforeEach(async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
})

test('click to filter: a Utility ability row sets ?ability and shows the chip', async ({
  page,
}) => {
  await open(page, `/teams/${APP.team}/utility?window=all`)
  const row = main(page)
    .getByRole('table')
    .first()
    .getByRole('button', { name: /^Filter by / })
    .first()
  const name = (await row.getAttribute('aria-label'))!.replace('Filter by ', '')
  await row.focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/[?&]ability=/)
  await expect(filterBar(page).getByRole('button', { name: `Ability: ${name}` })).toBeVisible()
})

test('click to filter: the Operator attack bar sets ?side=attacker and shows the chip', async ({
  page,
}) => {
  await open(page, `/teams/${APP.team}/operator?window=all`)
  await main(page)
    .getByRole('button', { name: /^Filter by Attack/ })
    .click()
  await expect(page).toHaveURL(/[?&]side=attacker/)
  await expect(
    filterBar(page)
      .getByRole('group', { name: 'Side' })
      .getByRole('button', { name: /^Attack/, pressed: true }),
  ).toBeVisible()
})

test('click to filter: a Players agent and a player name set ?agent and ?player with chips', async ({
  page,
}) => {
  await open(page, `/teams/${APP.team}/players?window=all`)
  const agent = main(page)
    .getByRole('button', { name: /^Filter by / })
    .nth(1)
  const label = (await agent.getAttribute('aria-label'))!.replace('Filter by ', '')
  await agent.click()
  await expect(page).toHaveURL(/[?&]agent=/)
  await expect(
    filterBar(page).getByRole('button', { name: new RegExp(`^Agent: ${label}`, 'i') }),
  ).toBeVisible()
  const player = main(page)
    .getByRole('button', { name: /^Filter by / })
    .first()
  const who = (await player.getAttribute('aria-label'))!.replace('Filter by ', '')
  await player.click()
  await expect(page).toHaveURL(/[?&]player=/)
  await expect(filterBar(page).getByRole('button', { name: `Player: ${who}` })).toBeVisible()
})

test('click to filter: a Spots agent icon sets ?agent', async ({ page }) => {
  await open(page, `/teams/${APP.team}/spots?window=all`)
  await main(page)
    .getByRole('button', { name: /^Filter by / })
    .first()
    .click()
  await expect(page).toHaveURL(/[?&]agent=/)
  await expect(
    filterBar(page).getByRole('button', { name: /^Agent: (?!All agents)/ }),
  ).toBeVisible()
})

test('utility table: player under the ability, no "By" column, numbers in their own cells', async ({
  page,
}) => {
  await open(page, `/teams/${APP.team}/utility?window=all`)
  const table = main(page).locator('table').first()
  expect(await table.locator('th').allInnerTexts()).not.toContain('By')
  const pads = await table
    .locator('tbody tr td:not(:first-child)')
    .evaluateAll((tds) => tds.map((td) => parseFloat(getComputedStyle(td).paddingLeft)))
  expect(pads.length).toBeGreaterThan(0)
  expect(Math.min(...pads)).toBeGreaterThanOrEqual(8)
  const spill = await table
    .locator('tbody tr td')
    .evaluateAll((tds) => tds.filter((td) => td.scrollWidth > td.clientWidth + 1).length)
  expect(spill).toBe(0)
})

test('utility map: a selected ability with no cell shows the empty card with Remove', async ({
  page,
}) => {
  await open(page, `/teams/${APP.team}/utility?window=all&ability=no-such-ability`)
  const card = main(page)
    .getByRole('status')
    .filter({ hasText: /^No .+ cell to draw/ })
  await expect(card).toContainText('A cell needs 8 casts to show')
  await card.getByRole('button', { name: /^Remove Ability/ }).click()
  await expect(page).not.toHaveURL(/ability=/)
})

test('spots: filters that leave no spot show the empty card and a Remove button', async ({
  page,
}) => {
  await open(page, `/teams/${APP.team}/spots?window=all&agent=nosuchagent`)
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
  await open(page, `/teams/${APP.team}/spots?window=all`)
  await expect(
    main(page)
      .getByRole('status')
      .filter({ hasText: /^No repeated spot on / }),
  ).toBeVisible()
  await expect(main(page).locator('section[data-attn=verdict]')).toHaveCount(0)
  await page.route(/\/api\/teams\/[^/]+\/habits/, async (r) => {
    const res = await r.fetch()
    const body = await res.json()
    const none = { x: 0, n: 0, unit: 'rounds', hidden: false, low: null, high: null, thin: true }
    await r.fulfill({
      response: res,
      json: { ...body, habits: body.habits.map((h: object) => ({ ...h, rate: none })) },
    })
  })
  await open(page, `/teams/${APP.team}/habits?window=all&map=lotus`)
  const card = main(page).getByRole('status').filter({ hasText: 'No habit to show on Lotus' })
  await expect(card.getByRole('button', { name: 'Remove Map: Lotus' })).toBeVisible()
})

test('head to head: Last N greys every team in the grid with its reason', async ({ page }) => {
  await open(page, `/teams/${APP.team}/matchup?window=last-10`)
  const grid = page.getByRole('region', { name: 'Pick your team' })
  const first = grid.locator('button[aria-disabled=true]').first()
  await expect(first).toContainText('Not with Last N maps')
})

test('map veto: the order names the window each team was read in', async ({ page }) => {
  await open(page, `/teams/${APP.team}/veto?vs=fnatic`)
  await expect(page.getByTestId('veto-windows')).toContainText(
    /Read in each team's own window: Cloud9, .+; Fnatic, .+\./,
  )
})
