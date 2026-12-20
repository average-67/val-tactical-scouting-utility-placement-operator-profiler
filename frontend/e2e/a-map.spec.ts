import { expect, test } from './fixtures'
import { APP } from './app'
import { VIEWPORTS, open } from './helpers'

test('Spots map: one tab stop, arrows and Home/End move between marks, names carry the side', async ({
  page,
}) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `/teams/${APP.team}/utility`)
  await page.getByRole('group', { name: 'Map view' }).getByRole('button', { name: 'Heat' }).click()
  const marks = page.getByRole('group', { name: /marks$/ }).locator('[data-mark]')
  await expect(marks.first()).toBeAttached()
  const count = await marks.count()
  await expect(page.locator('[data-mark][tabindex="0"]')).toHaveCount(1)
  await expect(marks.first()).toHaveAccessibleName(/, (attack|defence)/)
  await marks.first().focus()
  await expect(marks.first()).toBeFocused()
  await page.keyboard.press('End')
  await expect(marks.nth(count - 1)).toBeFocused()
  await page.keyboard.press('Home')
  await expect(marks.first()).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await expect(marks.first()).toBeFocused()
})

test('Spots map: Escape unpins the focused mark, and Alt or Ctrl with an arrow leaves focus alone', async ({
  page,
}) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `/teams/${APP.team}/utility`)
  await page.getByRole('group', { name: 'Map view' }).getByRole('button', { name: 'Heat' }).click()
  const marks = page.getByRole('group', { name: /marks$/ }).locator('[data-mark]')
  await marks.first().focus()
  await page.keyboard.press('Alt+ArrowRight')
  await page.keyboard.press('Control+ArrowRight')
  await expect(marks.first()).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(marks.first()).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('Escape')
  await expect(marks.first()).toHaveAttribute('aria-pressed', 'false')
})

test('Spots: a table row pins by keyboard with a 44 px target named after the ability', async ({
  page,
}) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `/teams/${APP.team}/utility`)
  const pin = page.getByRole('button', { name: /^Pin spot 1, / })
  const box = await pin.boundingBox()
  expect(box!.height).toBeGreaterThanOrEqual(44)
  expect(box!.width).toBeGreaterThanOrEqual(44)
  await pin.focus()
  await page.keyboard.press('Enter')
  await expect(pin).toHaveAttribute('aria-pressed', 'true')
})

test('Operator: a pin does not survive a map change', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `/teams/${APP.team}/operator?map=haven&window=all`)
  const mark = page.locator('[data-attn="operator-map"] [data-mark]').first()
  await mark.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByText('Pinned: click to unpin')).toBeVisible()
  const pick = async (name: string) => {
    await page.getByRole('button', { name: /^Edit map: / }).click()
    await page
      .getByRole('listbox', { name: 'Map' })
      .getByRole('option', { name: new RegExp(`^${name}`) })
      .click()
    await page.keyboard.press('Escape')
  }
  await pick('Pearl')
  await expect(page).toHaveURL(/map=pearl/)
  await pick('Haven')
  await expect(page).toHaveURL(/map=haven/)
  await expect(page.locator('[data-attn="operator-map"] [data-mark]').first()).toBeAttached()
  await expect(page.getByText('Pinned: click to unpin')).toHaveCount(0)
})

test('Spots: the verdict and KPIs follow the side filter', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `/teams/${APP.team}/utility?side=attacker`)
  const verdict = page.locator('[data-attn="verdict"]')
  await expect(verdict).toBeVisible()
  await expect(verdict).not.toContainText(/on defence/)
  await expect(page.locator('[data-attn="verdict"] ~ *').first()).not.toContainText(/, defence/)
})

test('Utility: both side KPIs show without a side filter and none under one', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `/teams/${APP.team}/utility`)
  await expect(page.getByText('Attack casts in marked cells')).toBeVisible()
  await expect(page.getByText('Defence casts in marked cells')).toBeVisible()
  await open(page, `/teams/${APP.team}/utility?side=attacker`)
  await expect(page.getByText('Attack casts in marked cells')).toHaveCount(0)
  await expect(page.getByText('Defence casts in marked cells')).toHaveCount(0)
})

test('Utility: every mark counts casts out of the casts that are drawn, under a side and a class filter', async ({
  page,
}) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `/teams/${APP.team}/utility?side=attacker`)
  const counts = async () => {
    const names = await page
      .locator('[data-attn="utility-map"] [data-mark]')
      .evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') ?? ''))
    const parsed = names.map((n) =>
      n
        .match(/(\d+) of (\d+) casts/)!
        .slice(1)
        .map(Number),
    )
    return { n: new Set(parsed.map(([, n]) => n)), x: parsed.reduce((t, [x]) => t + x, 0) }
  }
  const all = await counts()
  expect([...all.n]).toEqual([all.x])
  await page.getByRole('group', { name: 'Class' }).getByRole('button', { name: 'Smokes' }).click()
  const smokes = await counts()
  expect([...smokes.n]).toEqual([smokes.x])
  expect(smokes.x).toBeLessThan(all.x)
})

test('Utility: the verdict says its rate counts both sides under a side filter', async ({
  page,
}) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `/teams/${APP.team}/utility`)
  await expect(page.locator('[data-attn="verdict"]')).not.toContainText('on both sides')
  await open(page, `/teams/${APP.team}/utility?side=attacker`)
  await expect(page.locator('[data-attn="verdict"]')).toContainText(/of rounds on both sides\./)
})

test('Spots: filters that empty the list show one card with the x/n of spots and Remove', async ({
  page,
}) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `/teams/${APP.team}/utility?agent=nobody`)
  const card = page.getByRole('status').filter({ hasText: 'No spot for these filters' })
  await expect(card).toContainText(/0\/\d+ spots on [A-Z][a-z]+ match every filter above\./)
  await expect(card.getByRole('button', { name: /^Remove Agent/ })).toBeVisible()
  await expect(page.locator('[data-attn="spots-map"]')).toHaveCount(0)
})

test('Utility: no ability for the filters hides the verdict and KPIs', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `/teams/${APP.team}/utility?agent=nobody`)
  await expect(page.getByText('No ability for these filters')).toBeVisible()
  await expect(page.locator('[data-attn="verdict"]')).toHaveCount(0)
})

const NO_MAP = [
  [
    'a failed overview',
    500,
    {},
    'The team overview returned no map. Choose a map in the filters, or reload.',
  ],
  [
    'no games in the window',
    404,
    { code: 'no_games_in_window', params: {} },
    'No games for this filter. Try a wider window.',
  ],
  ['no maps in the window', 200, { maps: [] }, 'Maps: none in this window. Try a wider window.'],
] as const

for (const [route, name] of [
  ['/spots', 'Spots'],
  ['/utility', 'Utility'],
] as const) {
  test(`${name} says why there is no map to show`, async ({ page }) => {
    await page.setViewportSize(VIEWPORTS[0])
    for (const [, status, body, why] of NO_MAP) {
      await page.route('**/api/teams/*/overview*', (r) =>
        r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) }),
      )
      await open(page, `/teams/${APP.team}${route}`)
      const note = page.getByRole('status').filter({ hasText: `${name} needs a map` })
      await expect(note).toBeVisible()
      await expect(note).toContainText(why)
    }
  })
}

test('Utility: a player who is a second caster of an ability keeps it in the list, and the map says it draws every cast', async ({
  page,
}) => {
  await page.setViewportSize(VIEWPORTS[0])
  const first = page.waitForResponse(
    (r) => /\/api\/teams\/[^/]+\/spots\?/.test(r.url()) && r.status() === 200,
  )
  await open(page, `/teams/${APP.team}/utility?map=icebox&window=all`)
  const d = await (await first).json()
  const tops = new Map<string, string>(
    d.abilities.map((a: { ability: string; top_player: string | null }) => [
      a.ability,
      a.top_player ?? '',
    ]),
  )
  const second = d.spots.flatMap((s: { ability: string; players: string[] }) =>
    s.players.filter((p) => p !== tops.get(s.ability)).map((p) => ({ p, ability: s.ability })),
  )[0]
  expect(second).toBeTruthy()
  await open(page, `/teams/${APP.team}/utility?map=icebox&window=all&player=${second.p}`)
  const name = second.ability.replace(/-/g, ' ').replace(/^./, (c: string) => c.toUpperCase())
  await expect(page.getByRole('button', { name: `Filter by ${name}` })).toBeVisible()
  await expect(page.locator('[data-attn="utility-map"]')).toContainText(
    'The map still draws every cast of those abilities, because the map data does not record who cast.',
  )
})

test('Utility: hovering a row does not repaint the heat map', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0])
  await open(page, `/teams/${APP.team}/utility`)
  await expect(page.locator('[data-attn="utility-map"] canvas')).toBeVisible()
  await page.getByRole('button', { name: 'Where do they cast from?' }).click()
  await expect(page.getByRole('dialog')).toContainText(
    'hover or focus a row of the list to light its casts; tap one to keep only its casts',
  )
  await page.keyboard.press('Escape')
  await page.evaluate(() => {
    const w = window as unknown as { __puts: number }
    w.__puts = 0
    const orig = CanvasRenderingContext2D.prototype.putImageData
    CanvasRenderingContext2D.prototype.putImageData = function (...a: Parameters<typeof orig>) {
      w.__puts++
      return orig.apply(this, a)
    }
  })
  const rows = page.locator('[data-attn="utility-list"] tbody button')
  await rows.first().hover()
  await rows.nth(1).hover()
  await expect(
    page.locator('[data-attn="utility-map"] span.ring-foreground').first(),
  ).toBeAttached()
  await page.waitForTimeout(300)
  expect(await page.evaluate(() => (window as unknown as { __puts: number }).__puts)).toBe(0)
})

test('an old Spots link lands on Utility and keeps its filters', async ({ page }) => {
  await page.goto(`/teams/${APP.team}/spots?side=attacker&agent=jett`)
  await expect(page).toHaveURL(/\/utility\?.*side=attacker/)
  await expect(page).toHaveURL(/agent=jett/)
})
