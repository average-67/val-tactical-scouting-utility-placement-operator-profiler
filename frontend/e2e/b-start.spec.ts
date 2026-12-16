import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { APP } from './app'
import { VIEWPORTS, open } from './helpers'

const team = APP.team

async function patch(page: Page, pattern: RegExp, edit: (body: any) => void) {
  await page.route(pattern, async (route) => {
    if (route.request().method() !== 'GET') return route.fallback()
    let res = await route.fetch()
    for (let i = 0; i < 6 && res.status() === 429; i += 1) {
      await new Promise((r) => setTimeout(r, 5000))
      res = await route.fetch()
    }
    const body = await res.json()
    edit(body)
    await route.fulfill({ response: res, json: body })
  })
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[1])
})

test('Start says nothing about "no finding" while the Operator timing is still loading', async ({
  page,
}) => {
  let release = () => {}
  const held = new Promise<void>((r) => (release = r))
  await page.route(/\/api\/teams\/[^/]+\/maps\/operator/, async (route) => {
    await held
    await route.fallback()
  })
  await page.goto(`/teams/${team}`)
  await page.locator('h1').first().waitFor()
  await expect(page.locator('main [data-attn=sure-card]')).toHaveCount(0)
  await page.waitForTimeout(1500)
  await expect(page.locator('main').getByRole('status', { name: 'Loading' }).first()).toBeVisible()
  await expect(
    page.locator('main [data-attn=not-enough]').getByText("What we're sure of"),
  ).toHaveCount(0)
  release()
  await expect(page.locator('main [data-attn=sure-card]').first()).toBeVisible()
})

test('Start says which maps its Maps won and Rounds won leave out when the privacy floor hides some, each under its own total', async ({
  page,
}) => {
  await patch(page, /\/api\/teams\/[^/]+\/overview/, (body) => {
    const first = body.maps[0]
    first.maps = { ...first.maps, x: 0, n: 0, hidden: true }
    first.rounds = { ...first.rounds, x: 0, n: 0, hidden: true }
  })
  await open(page, `/teams/${team}`)
  const main = page.locator('main')
  await expect(main.getByText('Maps won (published only)')).toHaveCount(2)
  await expect(main.getByText('Rounds won (published only)')).toBeVisible()
  await expect(
    main.getByText('Left out: Lotus (13/41 maps). Too few games to publish.'),
  ).toHaveCount(2)
  await expect(page.locator('main a.lift').filter({ hasText: /^Economy/ })).toContainText(
    'Left out: Lotus',
  )
})

test('Start labels only the total that lost rows: hidden rounds do not make Maps won published only', async ({
  page,
}) => {
  await patch(page, /\/api\/teams\/[^/]+\/overview/, (body) => {
    for (const m of body.maps.slice(0, 3)) m.rounds = { ...m.rounds, x: 0, n: 0, hidden: true }
  })
  await open(page, `/teams/${team}`)
  const main = page.locator('main')
  await expect(main.getByText('Rounds won (published only)')).toBeVisible()
  await expect(main.getByText(/^Maps won \(published only\)/)).toHaveCount(0)
  await expect(
    main.getByText('Left out: Lotus, Haven and Pearl (26/41 maps). Too few games to publish.'),
  ).toHaveCount(1)
  await expect(page.locator('main a.lift').filter({ hasText: /^Economy/ })).not.toContainText(
    'Left out',
  )
})

test('when every map is hidden the totals read hidden, not none', async ({ page }) => {
  await patch(page, /\/api\/teams\/[^/]+\/overview/, (body) => {
    for (const m of body.maps) {
      m.maps = { ...m.maps, x: 0, n: 0, hidden: true }
      m.rounds = { ...m.rounds, x: 0, n: 0, hidden: true }
    }
  })
  await open(page, `/teams/${team}`)
  const strip = page
    .locator('main')
    .getByText('Maps won (published only)')
    .first()
    .locator('xpath=ancestor::*[contains(@class,"kpi") or self::section or self::div][1]')
  await expect(page.locator('main')).toContainText(
    /Maps won \(published only\)\s*too few maps to publish/,
  )
  await expect(page.locator('main')).toContainText(
    /Rounds won \(published only\)\s*too few rounds to publish/,
  )
  await expect(strip).not.toContainText('none in this window')
})

test('the utility answer names the rounds its rate counts and gives the after 20 s rate its own range', async ({
  page,
}) => {
  await patch(page, /\/api\/teams\/[^/]+\/spots/, (body) => {
    for (const s of body.spots)
      s.early = { ...s.early, x: 10, n: 40, low: 0.15, high: 0.38, hidden: false, thin: false }
  })
  await open(page, `/teams/${team}`)
  const answer = page.locator('[data-attn=utility-answer]')
  await expect(answer.locator('p').first()).toContainText(
    /% of their [A-Za-z]+ rounds on [A-Za-z ]+, on (attack|defence)\./,
  )
  await expect(
    answer.locator('li').filter({ hasText: 'Cast before 20 s' }).locator('[title^="Likely"]'),
  ).toHaveAttribute('title', 'Likely between 15% and 38%')
  await expect(
    answer.locator('li').filter({ hasText: 'Cast after 20 s' }).locator('[title^="Likely"]'),
  ).toHaveAttribute('title', 'Likely between 62% and 85%')
})

test('the Operator timing answer says it counts defence rounds of the team, not one player on both sides', async ({
  page,
}) => {
  await open(page, `/teams/${team}`)
  const answer = page.locator('[data-attn=operator-answer]')
  await expect(answer.locator('p').first()).toContainText(
    /Operator holders hold forward in \d+% of their defence rounds between 0 and 20 s/,
  )
  await expect(answer.locator('p').first()).not.toContainText(/Operator player/)
  await expect(answer).not.toContainText('both sides')
})

test('a failed utility request says it could not load instead of saying no spot repeats', async ({
  page,
}) => {
  await page.route(/\/api\/teams\/[^/]+\/maps\/operator/, async (route) => {
    await held
    await route.fallback()
  })
  await page.goto(`/teams/${team}`)
  await page.locator('h1').first().waitFor()
  await expect(page.locator('main [data-attn=sure-card]')).toHaveCount(0)
  await page.waitForTimeout(1500)
  await expect(page.locator('main').getByRole('status', { name: 'Loading' }).first()).toBeVisible()
  await expect(
    page.locator('main [data-attn=not-enough]').getByText("What we're sure of"),
  ).toHaveCount(0)
  release()
  await expect(page.locator('main [data-attn=sure-card]').first()).toBeVisible()
})

test('Start says which maps its Maps won and Rounds won leave out when the privacy floor hides some, each under its own total', async ({
  page,
}) => {
  await patch(page, /\/api\/teams\/[^/]+\/overview/, (body) => {
    const first = body.maps[0]
    first.maps = { ...first.maps, x: 0, n: 0, hidden: true }
    first.rounds = { ...first.rounds, x: 0, n: 0, hidden: true }
  })
  await open(page, `/teams/${team}`)
  const main = page.locator('main')
  await expect(main.getByText('Maps won (published only)')).toHaveCount(2)
  await expect(main.getByText('Rounds won (published only)')).toBeVisible()
  await expect(
    main.getByText('Left out: Lotus (13/41 maps). Too few games to publish.'),
  ).toHaveCount(2)
  await expect(page.locator('main a.lift').filter({ hasText: /^Economy/ })).toContainText(
    'Left out: Lotus',
  )
})

test('Start labels only the total that lost rows: hidden rounds do not make Maps won published only', async ({
  page,
}) => {
  await patch(page, /\/api\/teams\/[^/]+\/overview/, (body) => {
    for (const m of body.maps.slice(0, 3)) m.rounds = { ...m.rounds, x: 0, n: 0, hidden: true }
  })
  await open(page, `/teams/${team}`)
  const main = page.locator('main')
  await expect(main.getByText('Rounds won (published only)')).toBeVisible()
  await expect(main.getByText(/^Maps won \(published only\)/)).toHaveCount(0)
  await expect(
    main.getByText('Left out: Lotus, Haven and Pearl (26/41 maps). Too few games to publish.'),
  ).toHaveCount(1)
  await expect(page.locator('main a.lift').filter({ hasText: /^Economy/ })).not.toContainText(
    'Left out',
  )
})

test('when every map is hidden the totals read hidden, not none', async ({ page }) => {
  await patch(page, /\/api\/teams\/[^/]+\/overview/, (body) => {
    for (const m of body.maps) {
      m.maps = { ...m.maps, x: 0, n: 0, hidden: true }
      m.rounds = { ...m.rounds, x: 0, n: 0, hidden: true }
    }
  })
  await open(page, `/teams/${team}`)
  const strip = page
    .locator('main')
    .getByText('Maps won (published only)')
    .first()
    .locator('xpath=ancestor::*[contains(@class,"kpi") or self::section or self::div][1]')
  await expect(page.locator('main')).toContainText(
    /Maps won \(published only\)\s*too few maps to publish/,
  )
  await expect(page.locator('main')).toContainText(
    /Rounds won \(published only\)\s*too few rounds to publish/,
  )
  await expect(strip).not.toContainText('none in this window')
})

test('the utility answer names the rounds its rate counts and gives the after 20 s rate its own range', async ({
  page,
}) => {
  await patch(page, /\/api\/teams\/[^/]+\/spots/, (body) => {
    for (const s of body.spots)
      s.early = { ...s.early, x: 10, n: 40, low: 0.15, high: 0.38, hidden: false, thin: false }
  })
  await open(page, `/teams/${team}`)
  const answer = page.locator('[data-attn=utility-answer]')
  await expect(answer.locator('p').first()).toContainText(
    /% of their [A-Za-z]+ rounds on [A-Za-z ]+, on (attack|defence)\./,
  )
  await expect(
    answer.locator('li').filter({ hasText: 'Cast before 20 s' }).locator('[title^="Likely"]'),
  ).toHaveAttribute('title', 'Likely between 15% and 38%')
  await expect(
    answer.locator('li').filter({ hasText: 'Cast after 20 s' }).locator('[title^="Likely"]'),
  ).toHaveAttribute('title', 'Likely between 62% and 85%')
})

test('the Operator timing answer says it counts defence rounds of the team, not one player on both sides', async ({
  page,
}) => {
  await open(page, `/teams/${team}`)
  const answer = page.locator('[data-attn=operator-answer]')
  await expect(answer.locator('p').first()).toContainText(
    /Operator holders hold forward in \d+% of their defence rounds between 0 and 20 s/,
  )
  await expect(answer.locator('p').first()).not.toContainText(/Operator player/)
  await expect(answer).not.toContainText('both sides')
})

test('a failed utility request says it could not load instead of saying no spot repeats', async ({
  page,
}) => {
  await page.route(/\/api\/teams\/[^/]+\/spots/, (route) =>
    route.fulfill({ status: 500, json: { code: 'internal', params: {} } }),
  )
  await open(page, `/teams/${team}`)
  const gaps = page.locator('main [data-attn=not-enough]')
  await gaps.locator('summary').click()
  await expect(gaps).toContainText(/Where their utility goes/)
  await expect(gaps).toContainText(/could not load/i)
  await expect(gaps).not.toContainText(/No spot repeats/)
})

test('a Start card link keeps the map the card was built on', async ({ page }) => {
  await open(page, `/teams/${team}`)
  const link = page
    .locator('main [data-attn=sure-card]')
    .filter({ hasText: /they play/ })
    .getByRole('link')
  await expect(link).toHaveAttribute('href', /[?&]map=[a-z]+/)
})

test('Start tiles that need a map stop loading and say why when the team has no map in the window', async ({
  page,
}) => {
  await patch(page, /\/api\/teams\/[^/]+\/overview/, (body) => {
    body.maps = []
  })
  await open(page, `/teams/${team}`)
  await expect(page.getByLabel('Loading')).toHaveCount(0)
  const gaps = page.locator('main [data-attn=not-enough]')
  await gaps.locator('summary').click()
  for (const name of ['Utility', 'Spots'])
    await expect(gaps.locator('li').filter({ hasText: new RegExp(`^${name}`) })).toContainText(
      'no maps in this window',
    )
})

test('Start cards for the first ban and the repeated spot set their x/n against the league x/n', async ({
  page,
}) => {
  await patch(page, /\/api\/teams\/[^/]+\/habits/, (body) => {
    body.habits = body.habits.filter((h: { key: string }) => h.key !== 'comp')
  })
  await open(page, `/teams/${team}`)
  const cards = page.locator('main [data-attn=sure-card]')
  const ban = cards.filter({ hasText: /usual first ban/ })
  await expect(ban).toHaveCount(1)
  await expect(ban).toContainText(/[A-Z][a-z]+ is their usual first ban/)
  await expect(ban).toContainText(/\d+\/\d+ series/)
  await expect(ban).toContainText(
    /Checked on later series: their earlier first ban named the next one in \d+\/\d+, the league's most common first ban in \d+\/\d+\./,
  )
  await expect(ban).not.toContainText(/steps?/)
  const spot = cards.filter({ hasText: /same spot/i })
  await expect(spot).toHaveCount(1)
  await expect(spot).toContainText(/\d+\/\d+ rounds/)
  await expect(spot).toContainText(/Other teams on this map and side: \d+% \d+\/\d+ rounds/)
  await expect(spot).toContainText(/Checked on later maps: .*\d+\/\d+/)
  await expect(spot.getByRole('link')).toHaveAttribute('href', /map=[a-z]+/)
})

test('when four findings held up, the three shown are the measured ones with the widest margin, and a card with no measured margin comes last', async ({
  page,
}) => {
  await patch(page, /\/api\/reference/, (body) => {
    const gain: Record<string, number> = { veto_first_ban: 0.9, spots_own: 0.5, comp: 0.4 }
    for (const e of body.evaluation) if (e.kind in gain) e.gain = gain[e.kind]
  })
  await open(page, `/teams/${team}`)
  const cards = page.locator('main [data-attn=sure-card]')
  await expect(cards).toHaveCount(3)
  await expect(cards.nth(0)).toContainText(/usual first ban/)
  await expect(cards.nth(1)).toContainText(/same spot/i)
  await expect(cards.nth(2)).toContainText(/they play/)
  await expect(cards.filter({ hasText: /holds the Operator/ })).toHaveCount(0)
})

test('How often these held lists the first ban, comp and spot tests with the league x/n beside ours', async ({
  page,
}) => {
  await open(page, `/teams/${team}`)
  const strip = page.locator('main section[aria-labelledby=held-h]')
  for (const [row, unit] of [
    ['First ban repeats in later series', 'series'],
    ['Top comp repeats on the same map', 'maps'],
    ['Habit spots repeat in later maps', 'maps'],
  ]) {
    const li = strip.locator('li').filter({ hasText: row })
    await expect(li).toHaveCount(1)
    await expect(li).toContainText(
      new RegExp(`\\d+/\\d+ ${unit}.*league \\d+% \\d+/\\d+ ${unit}`, 's'),
    )
  }
})

test('with no map the Start answers say there is no map instead of loading forever', async ({
  page,
}) => {
  await patch(page, /\/api\/teams\/[^/]+\/overview/, (body) => {
    body.maps = []
  })
  await patch(page, /\/api\/teams\/[^/]+\/operator(\?|$)/, (body) => {
    body.by_map = []
  })
  await open(page, `/teams/${team}`)
  await expect(page.locator('main')).not.toContainText(/Loading their/)
  const gaps = page.locator('main [data-attn=not-enough]')
  await gaps.locator('summary').click()
  for (const name of ['Where their utility goes', 'How the Operator player holds'])
    await expect(gaps.locator('li').filter({ hasText: name })).toContainText(
      'no maps in this window',
    )
})

test('a failed Operator timing does not leave a stray full stop', async ({ page }) => {
  await page.route(/\/api\/teams\/[^/]+\/spots/, (route) =>
    route.fulfill({
      status: 404,
      json: { code: 'below_privacy_floor', params: { team, window: 'all', feature: 'spots' } },
    }),
  )
  await page.route(/\/api\/teams\/[^/]+\/maps\/operator/, (route) =>
    route.fulfill({ status: 500, json: { code: 'internal', params: {} } }),
  )
  await open(page, `/teams/${team}`)
  const gaps = page.locator('main [data-attn=not-enough]')
  await gaps.locator('summary').click()
  const operator = gaps.locator('li').filter({ hasText: 'How the Operator player holds' })
  await expect(operator).toContainText(/could not load\. Try again in a moment\./)
  await expect(operator).not.toContainText(/ \./)
})

test('when the overview request fails on the network the map-less blocks say it could not load, not that there are no maps', async ({
  page,
}) => {
  await page.route(/\/api\/teams\/[^/]+\/overview/, (route) => route.abort())
  await patch(page, /\/api\/teams\/[^/]+\/operator(\?|$)/, (body) => {
    body.by_map = []
  })
  await open(page, `/teams/${team}`)
  const gaps = page.locator('main [data-attn=not-enough]')
  await gaps.locator('summary').click()
  for (const name of [
    'Where their utility goes',
    'How the Operator player holds',
    'Utility',
    'Spots',
  ]) {
    const row = gaps.locator('li').filter({ hasText: new RegExp(`^${name}`) })
    await expect(row).toContainText('Their overview could not load. Try again in a moment.')
    await expect(row).not.toContainText('no maps in this window')
  }
})

test('a 404 with a null body from the spots request does not break the page', async ({ page }) => {
  await page.route(/\/api\/teams\/[^/]+\/spots/, (route) =>
    route.fulfill({ status: 404, contentType: 'application/json', body: 'null' }),
  )
  await open(page, `/teams/${team}`)
  await expect(page.locator('h1').first()).toHaveText(/^Scouting /)
  const gaps = page.locator('main [data-attn=not-enough]')
  await gaps.locator('summary').click()
  await expect(gaps.locator('li').filter({ hasText: 'Where their utility goes' })).toBeVisible()
})

test('Start writes 0 to 20 s with no dashes and one spot in the singular', async ({ page }) => {
  await patch(page, /\/api\/teams\/[^/]+\/spots/, (body) => {
    body.spots = body.spots.slice(0, 1)
    body.spots[0].rounds = { ...body.spots[0].rounds, x: 1, n: 3, thin: true }
  })
  await open(page, `/teams/${team}`)
  const operator = page.locator('[data-attn=operator-answer]')
  await expect(operator).toContainText(
    /0 to 20 s \d+% \d+\/\d+ rounds; 20 to 40 s \d+% \d+\/\d+ rounds/,
  )
  await expect(operator).toContainText(/\d+ to \d+ s/)
  await expect(operator).not.toContainText(/[–—]/)
  const gaps = page.locator('main [data-attn=not-enough]')
  await gaps.locator('summary').click()
  await expect(gaps.locator('li').filter({ hasText: 'Where their utility goes' })).toContainText(
    /1 spot on [A-Z][a-z]+, none with 8/,
  )
})

test('the Counters tile and the none of their habits line read as whole sentences', async ({
  page,
}) => {
  await patch(page, /\/api\/teams\/[^/]+\/counters/, (body) => {
    body.suggestions = [
      { ...body.suggestions[0], rule: 'operator_hold', map: null, side: null, subject: null },
    ]
  })
  await patch(page, /\/api\/reference/, (body) => {
    body.tests = []
    body.evaluation = []
  })
  await open(page, `/teams/${team}`)
  await expect(page.locator('main a.lift').filter({ hasText: /^Counters/ })).toContainText(
    'Expect an Operator.',
  )
  const gaps = page.locator('main [data-attn=not-enough]')
  await gaps.locator('summary').click()
  await expect(gaps).toContainText(
    'None of their habits repeat often enough in this window to show.',
  )
})

test('an Operator window with no defence rounds is worded as too few rounds, not as none or 0%', async ({
  page,
}) => {
  await patch(page, /\/api\/teams\/[^/]+\/maps\/operator/, (body) => {
    body.windows[0].rate = { ...body.windows[0].rate, x: 0, n: 0, hidden: true, thin: false }
  })
  await open(page, `/teams/${team}`)
  const first = page.locator('[data-attn=operator-answer] p').first()
  await expect(first).toContainText(/too few defence rounds/)
  await expect(first).not.toContainText(/none|0%/)
})
