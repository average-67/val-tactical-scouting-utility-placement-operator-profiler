import type { Page } from '@playwright/test'
import { expect, open, settled, type Journey } from './test'

const team = '/teams/cloud9'
const opponent = 'sentinels'

const mapFilter = (page: Page) => page.getByRole('button', { name: /^Edit map: / })
const gamesFilter = (page: Page) => page.getByRole('button', { name: /^Edit games: / })

const season = (name: string, path: string) => ({
  name: `the season filter on ${name}`,
  path,
  pick: async (page: Page) => {
    await gamesFilter(page).click()
    await page.getByRole('button', { name: /^2025/ }).click()
  },
  url: /window=2025/,
  shows: (page: Page) => gamesFilter(page).filter({ hasText: 'Season 2025' }),
})

const map = (name: string, path: string) => ({
  name: `the map filter on ${name}`,
  path,
  pick: async (page: Page) => {
    await mapFilter(page).click()
    await page.getByRole('option', { name: /^Haven/ }).click()
  },
  url: /map=haven/,
  shows: (page: Page) => mapFilter(page).filter({ hasText: 'Haven' }),
})

const draft: Journey[] = [
  {
    name: 'a veto is played step by step, and the address keeps it',
    run: async (page) => {
      await open(page, `${team}/matchup?vs=${opponent}`)
      const maps = page.getByRole('button', { name: /^(Ban|Pick) \w+(,|$)/ })
      await expect(page.getByText('Cloud9 bans a map')).toBeVisible()
      const pool = (
        await maps.evaluateAll((all) => all.map((b) => b.getAttribute('aria-label')))
      ).map((label) => label?.match(/^Ban (\w+)/)?.[1] ?? '')
      expect(pool).toHaveLength(7)
      const take = (name: string) =>
        page.getByRole('button', { name: new RegExp(`^(Ban|Pick) ${name}(,|$)`) }).click()
      await take(pool[0]!)
      await expect(page.getByText('Sentinels bans a map')).toBeVisible()
      await take(pool[1]!)
      await expect(page.getByText('Cloud9 picks a map')).toBeVisible()
      await page.getByRole('button', { name: 'Undo' }).click()
      await expect(page).toHaveURL(new RegExp(`gone=${pool[0]!.toLowerCase()}(&|$)`))
      for (const name of pool.slice(1, 6)) await take(name)
      await expect(page.getByText(`They play ${pool[2]}, ${pool[3]} and ${pool[6]}`)).toBeVisible()
      await page
        .getByRole('radio', { name: 'Sentinels' })
        .or(page.getByRole('button', { name: 'Sentinels', exact: true }))
        .first()
        .click()
      await expect(page.getByText('Sentinels bans a map')).toBeVisible()
      await expect(page).toHaveURL(/first=opponent/)
    },
  },
]

export const APP = {
  baseURL: 'http://localhost:8200',
  teamPath: team,
  opponent,
  opponentName: 'Sentinels',
  percentAllowlist: [] as string[],
  pages: [
    { path: '/teams', heading: 'Who do you want to scout?' },
    {
      path: team,
      heading: 'Scouting Cloud9',
      shows: ['Maps won', /^Defence utility on /, /^Operator on /, 'Key habits'],
    },
    { path: `${team}/operator`, heading: 'Weapons' },
    { path: `${team}/utility`, heading: 'Utility', shows: [/\d+(\/| of )\d+ rounds/] },
    { path: `${team}/economy`, heading: 'Economy', shows: ['Standout buy'] },
    { path: `${team}/players`, heading: 'Players', shows: ['v1c', /\d+(\/| of )\d+ maps/] },
    { path: `${team}/habits`, heading: 'Habits', shows: ['Top habit'] },
    {
      path: `${team}/maps`,
      heading: 'Maps',
      shows: [/^Top (pick|first ban)/],
    },
    { path: `${team}/matchup`, heading: 'Head to head' },
    { path: `${team}/matchup?vs=${opponent}`, heading: 'Cloud9 vs Sentinels' },
    { path: `${team}/report?vs=${opponent}`, heading: 'Cloud9 vs Sentinels' },
    { path: `${team}/forecast?map=haven`, heading: 'Beat the forecast' },
    {
      path: '/accuracy',
      heading: 'Accuracy',
      shows: [/\d+(\/| of )\d+ calls did better than a guess/, 'First ban of the veto'],
    },
    { path: '/about', heading: 'About' },
    { path: '/privacy', heading: 'Privacy' },
    { path: '/terms', heading: 'Terms', shows: [/Riot Games/] },
  ] as { path: string; heading: string; shows?: (string | RegExp)[] }[],
  filters: [
    season('Start', team),
    season('Habits', `${team}/habits`),
    season('Maps', `${team}/maps`),
    season('Economy', `${team}/economy`),
    season('Players', `${team}/players`),
    season('Weapons', `${team}/operator`),
    season('Utility', `${team}/utility`),
    map('Habits', `${team}/habits`),
    map('Players', `${team}/players`),
    map('Weapons', `${team}/operator`),
    map('Utility', `${team}/utility`),
  ],
  filterJourneys: [
    {
      name: 'Weapons opens on every map and names who holds the gun on one',
      run: async (page) => {
        await open(page, `${team}/operator`)
        await expect(mapFilter(page)).toContainText('All')
        await open(page, `${team}/operator?map=haven`)
        await expect(page.getByRole('heading', { name: /^\w+ player$/ })).toBeVisible()
        await expect(
          page
            .getByRole('main')
            .getByText(/\d+(?: of |\/)\d+ (defence )?rounds/)
            .first(),
        ).toBeAttached()
      },
    },
    {
      name: 'Utility opens on their most played map',
      run: async (page) => {
        await open(page, `${team}/utility`)
        await expect(mapFilter(page)).not.toContainText('All')
      },
    },
  ] as Journey[],
  navigation: [
    {
      name: 'a last match opens its page, with our calls for its veto',
      run: async (page) => {
        await open(page, `${team}?window=2025`)
        await page.locator('[data-tile=matches]').getByRole('link').last().click()
        await expect(page).toHaveURL(/\/match\?.*match=/)
        await settled(page)
        await page.getByRole('button', { name: 'What we called' }).click()
        await expect(page).toHaveURL(/tab=calls/)
        const steps = page.getByTestId('replay-steps')
        await expect(steps.getByLabel('Our names').first()).toBeVisible()
        await expect(steps.getByLabel(/^(right|wrong)$/).first()).toBeVisible()
      },
    },
    {
      name: 'the report paper can be dark, and stays so',
      run: async (page) => {
        await open(page, `${team}/report?vs=${opponent}`)
        const paper = page.getByRole('article', { name: 'Match report' })
        const dark = page.getByRole('button', { name: 'Dark', exact: true })
        await page.getByRole('button', { name: 'Light', exact: true }).click()
        await expect(paper).toHaveCSS('background-color', 'rgb(232, 235, 238)')
        await page.emulateMedia({ media: 'print' })
        await expect(paper).toHaveCSS('background-color', 'rgb(255, 255, 255)')
        await page.emulateMedia({ media: null })
        await dark.click()
        await expect(paper).toHaveCSS('background-color', 'rgb(11, 11, 13)')
        await page.reload()
        await page.emulateMedia({ media: 'print' })
        await expect(paper).toHaveCSS('background-color', 'rgb(11, 11, 13)')
        await expect(dark).toBeHidden()
      },
    },
  ] as Journey[],
  draft,
  forecast: {
    path: `${team}/forecast?map=haven`,
    call: async (page: Page) => {
      await page
        .getByRole('list', { name: /^(Maps|Agents)$/ })
        .first()
        .locator('button:enabled')
        .first()
        .click()
      await page.getByRole('button', { name: /^Call / }).click()
    },
    more: [
      {
        name: 'a mark on the map is checked against their usual spots',
        run: async (page) => {
          await open(page, `${team}/forecast?map=haven`)
          const board = page.getByRole('button', { name: /^Mark a place on Haven/ })
          await board.focus()
          await board.press('ArrowRight')
          await expect(page.getByText(/^Your mark: /)).toBeVisible()
          await board.press('Enter')
          await expect(page.getByText(/^You found [01]\/1/)).toBeVisible()
        },
      },
    ] as Journey[],
  },
}
