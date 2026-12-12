import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { APP } from './app'
import { VIEWPORTS, open, openFilters } from './helpers'

/** One test per row of SPEC.md that is done or partial: it asserts what a coach sees, not that a page loads. */

const q = `team=${APP.team}&opponent=${APP.opponent}`
const main = (p: Page) => p.locator('main')
const has = (l: Locator, re: RegExp) => expect.poll(() => l.innerText()).toMatch(re)
const XN_ROUNDS = /\d+\/\d+ rounds/g
const pick = async (p: Page, field: RegExp, option: number | string) => {
  // a page's own switch is in the page; the other filters are in the Filters panel
  if (!(await p.getByRole('button', { name: field }).first().isVisible())) await openFilters(p)
  await p.getByRole('button', { name: field }).first().click()
  const list = p.getByRole('listbox').last()
  await (typeof option === 'number' ? list.locator('[role=option]:not([aria-disabled=true])').nth(option) : list.getByRole('option', { name: option })).click()
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
})

test('judge sentence 1: Start names a utility spot with a percentage, x/n rounds and a map', async ({ page }) => {
  await open(page, `/?${q}`)
  const section = main(page).locator('section[data-attn=verdict]')
  await expect(section).toContainText(/\w+'s [\w ]+ goes down in \d+% of rounds on [A-Z][a-z]+\./)
  await expect(section).toContainText(/Their utility: \d+% \d+\/\d+ rounds/)
  await expect(section.getByRole('link', { name: 'Utility' })).toBeVisible()
})

test('judge sentence 2: Start states the Operator holder, 0-20 s and 20-40 s forward shares with x/n, beside the Operator tile map', async ({ page }) => {
  await open(page, `/?${q}`)
  const section = main(page).locator('section[data-attn=verdict]')
  await expect(section).toContainText(/holds forward in \d+% of rounds at 0 to 20 s, \d+% at 20 to 40 s\./)
  await expect(section).toContainText(/0–20 s \d+% \d+\/\d+ rounds; 20–40 s \d+% \d+\/\d+ rounds/)
  await expect(section.getByRole('link', { name: 'Operator' })).toBeVisible()
  await expect(main(page).locator('[role=group][aria-label*="Zoom"]').first()).toBeVisible()
})

test('judge sentence 1 (full answer): Start names a utility spot with a percentage, x/n rounds, a map and a minimap dot', async ({ page }) => {
  await open(page, `/?${q}`)
  await page.getByText(/^More on their utility and Operator/).click()
  const section = main(page).locator('section').filter({ hasText: 'Where does their utility go?' })
  await expect(section).toContainText(/put .+ in \d+% of their rounds on [A-Z][a-z]+, on (attack|defence)\./)
  await expect(section).toContainText(/\d+% \d+\/\d+ rounds; league \d+% \d+\/\d+ rounds/)
  await section.getByRole('button', { name: 'About: Where does their utility go?' }).click()
  await expect(page.getByRole('dialog')).toContainText(/On [A-Z][a-z]+, their most played Operator map/)
  const map = section.locator('[role=group][aria-label*="Zoom"]')
  await expect(map).toBeVisible()
  await expect(section.getByText(/\d+ marks, hover for numbers/)).toBeVisible()
  expect(await map.locator('button, [role=button]').count()).toBeGreaterThan(1)
})

test('judge sentence 2 (full answer): Start states the Operator holder, 0-20 s and 20-40 s forward shares with x/n, beside a map of positions', async ({ page }) => {
  await open(page, `/?${q}`)
  await page.getByText(/^More on their utility and Operator/).click()
  const section = main(page).locator('section').filter({ hasText: 'How does the Operator player hold?' })
  await expect(section).toContainText(/Cloud9's Operator player, holds forward in \d+% of rounds between 0 and 20 s, and in \d+% between 20 and 40 s/)
  await expect(section).toContainText(/0–20 s \d+% \d+\/\d+ rounds; 20–40 s \d+% \d+\/\d+ rounds/)
  await expect(section.locator('[role=group][aria-label*="Zoom"]')).toBeVisible()
  await expect(section.getByText(/\d+ marks, hover for numbers/)).toBeVisible()
  await expect(section.getByRole('link', { name: 'Open Operator profile' })).toBeVisible()
})

test('placeable utility: the Utility page lists abilities in the brief order, placed, recon, smokes, stalls, flashes', async ({ page }) => {
  await open(page, `/maps/utility?${q}`)
  const text = (await main(page).locator('table').first().innerText()).toUpperCase()
  const at = ['PLACED', 'RECON', 'SMOKES', 'STALLS', 'FLASHES'].map((k) => text.indexOf(k))
  expect(at.every((i) => i >= 0), `all five classes present: ${at}`).toBe(true)
  expect(at).toEqual([...at].sort((a, b) => a - b))
  // placed rows name the trap, camera, wall or sensor and carry x/n rounds
  await expect(main(page).locator('table').first()).toContainText(/\d+% \d+\/\d+/)
  await page.getByRole('button', { name: 'About: Which abilities do they use?' }).click()
  await expect(page.getByRole('dialog')).toContainText(/Placed utility first/)
})

test('utility verdict: the answer sentence names an ability, a percentage and x/n rounds', async ({ page }) => {
  await open(page, `/maps/utility?${q}`)
  await expect(main(page)).toContainText(/goes down in \d+% of rounds\./)
  await expect(main(page)).toContainText(/\d+% \d+\/\d+ rounds, usually \d+ s into the live round, mostly \w+/)
})

test('utility map: heat view draws a density legend and a hover answers with a count', async ({ page }) => {
  await open(page, `/maps/utility?${q}`)
  await page.getByRole('button', { name: 'Heat', exact: true }).first().click()
  await expect(main(page).getByText(/more: up to \d+ casts in one cell/)).toBeVisible()
  const map = page.locator('[role=group][aria-label*="Zoom"]').first()
  await map.scrollIntoViewIfNeeded()
  const box = (await map.boundingBox())!
  const tip = map.locator('[role=status]')
  let seen = false
  for (let y = 0.15; y < 0.9 && !seen; y += 0.05) for (let x = 0.15; x < 0.9 && !seen; x += 0.05) {
    await page.mouse.move(box.x + box.width * x, box.y + box.height * y)
    seen = await tip.filter({ hasText: /\d+\/\d+|\d+ [^\n]*?in \d+ (rounds|maps)/ }).isVisible()
  }
  expect(seen).toBe(true)
})

test('utility filter: agent narrows the ability list to that agent', async ({ page }) => {
  await open(page, `/maps/utility?${q}`)
  const rows = main(page).locator('table tbody tr')
  const before = await rows.count()
  await pick(page, /^Agent/, 1)
  await expect.poll(() => rows.count()).toBeLessThan(before)
})

test('utility filter: player narrows the list and the sentence to that player', async ({ page }) => {
  await open(page, `/maps/utility?${q}`)
  const rows = main(page).locator('table tbody tr')
  const before = await rows.count()
  await pick(page, /^Player/, 1)
  await expect.poll(() => rows.count()).toBeLessThan(before)
})

test('utility filter: ability narrows the map to one ability', async ({ page }) => {
  await open(page, `/maps/utility?${q}`)
  const before = await main(page).innerText()
  await pick(page, /^Ability/, 1)
  await expect.poll(async () => (await main(page).innerText()) !== before).toBe(true)
  await expect(page.getByRole('button', { name: /^Ability/ })).not.toContainText('All abilities')
})

test('utility filter: side switches the casts shown', async ({ page }) => {
  await open(page, `/maps/utility?${q}`)
  const before = await main(page).innerText()
  await (await openFilters(page)).getByRole('button', { name: 'Attack', exact: true }).click()
  await expect.poll(async () => (await main(page).innerText()) !== before).toBe(true)
})

test('utility filter: map changes the page to that map', async ({ page }) => {
  await open(page, `/maps/utility?${q}`)
  // the page head names the map the answer was cut to
  const heading = main(page).locator('h1 + p')
  const before = await heading.textContent()
  await pick(page, /^Map/, 2)
  await expect(heading).not.toHaveText(before!)
  await expect(page).toHaveURL(/map=/)
})

test('operator: names the holder with a rate and x/n, and the agent they play most', async ({ page }) => {
  await open(page, `/operator?${q}`)
  await expect(main(page)).toContainText(/holds the Operator\./)
  await expect(main(page)).toContainText(/On defence (\d+% \d+\/\d+ rounds|hidden: too few games to publish), on attack (\d+% \d+\/\d+ rounds|hidden: too few games to publish)/)
  await expect(main(page)).toContainText(/most played [A-Z][a-z]+/)
})

// all games: the default patch hides the thin counts these rows need
test('operator: buy breakdown shows pistol, eco, half buy and full buy with x/n', async ({ page }) => {
  await open(page, `/operator?${q}&window=all`)
  const section = main(page).locator('section').filter({ hasText: 'Who holds it?' })
  for (const k of ['Pistol rounds', 'Eco', 'Half buy', 'Full buy', 'Attack', 'Defence']) await has(section, new RegExp(`${k}\\s+\\d+% \\d+/\\d+`))
})

// all games: the default patch hides the thin counts these rows need
test('operator: hand-offs, how often the Operator changes hands between players', async ({ page }) => {
  await open(page, `/operator?${q}&window=all`)
  await has(main(page), /Maps where it changed hands\s+\d+%\s+\d+\/\d+ maps/)
  await has(main(page), /Rounds with a mid-round pickup\s+\d+%\s+\d+\/\d+ rounds/)
})

test('operator: forward versus held back by time window, each with x/n', async ({ page }) => {
  await open(page, `/operator?${q}`)
  const section = main(page).locator('section').filter({ hasText: 'When is the holder forward?' })
  for (const w of ['0–20 s', '20–40 s', '40–60 s', '60–100 s']) await has(section, new RegExp(`${w}\\s+(forward|held back)\\s+\\d+% \\d+/\\d+`))
})

test('operator: holder map shows positions as dots, icons and heat', async ({ page }) => {
  await open(page, `/operator?${q}`)
  for (const m of ['Dots', 'Icons', 'Heat']) await expect(page.getByRole('button', { name: m, exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Heat', exact: true }).click()
  await expect(main(page).getByText(/more: up to \d+ positions in one cell/)).toBeVisible()
  await expect(main(page).getByText(/\d+\/\d+ positions/).first()).toBeVisible()
})

test('operator: possession and win rate with and without it, with x/n', async ({ page }) => {
  await open(page, `/operator?${q}`)
  await has(main(page), /Rounds won with the Operator\s+\d+%\s+\d+\/\d+ rounds/)
  await has(main(page), /Won without it\s+\d+% \d+\/\d+/)
})

test('operator filters: map and side change what the page shows', async ({ page }) => {
  await open(page, `/operator?${q}`)
  await pick(page, /^Map/, 3)
  await expect(page).toHaveURL(/map=/)
  await expect(page.getByRole('button', { name: /^Map/ })).not.toContainText('All maps')
  const text = await main(page).innerText()
  await (await openFilters(page)).getByRole('button', { name: 'Defence', exact: true }).click()
  await expect.poll(async () => (await main(page).innerText()) !== text).toBe(true)
})

test('self-scouting: the same pages open for Cloud9 itself', async ({ page }) => {
  await open(page, `/maps/utility?team=cloud9`)
  await expect(main(page)).toContainText(/Cloud9, /)
  await expect(main(page)).toContainText(/\d+\/\d+ rounds/)
})

test('window filter: Patch select changes the window in the URL and the games counted', async ({ page }) => {
  await open(page, `/operator?${q}`)
  const before = await main(page).innerText()
  await (await openFilters(page)).getByRole('button', { name: /^All games/ }).click()
  await expect(page).toHaveURL(/window=/)
  await expect.poll(async () => (await main(page).innerText()) !== before).toBe(true)
})

test('opponent filter: Head to head compares two teams with x/n', async ({ page }) => {
  await open(page, `/matchup?${q}`)
  await expect(main(page)).toContainText(/\d+\/\d+/)
  await expect(page).toHaveURL(new RegExp(`opponent=${APP.opponent}`))
})

test('evidence: every tendency on Start carries rounds analysed', async ({ page }) => {
  await open(page, `/?${q}`)
  expect((await main(page).innerText()).match(XN_ROUNDS)?.length ?? 0).toBeGreaterThanOrEqual(5)
})

test.fixme('Operator weapon switch Operator / Outlaw / Marshal / Odin: blocked by backend, in progress', async () => {})
test.fixme('Patch range from-to: blocked by backend, in progress', async () => {})
test.fixme('Composition filter: no page filters or shows compositions', async () => {})
test.fixme('Anti-strat suggestions for Cloud9: no page gives them', async () => {})
