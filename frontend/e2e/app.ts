import type { Page } from '@playwright/test'

/** The map filter of the page. */
export const mapFilter = (p: Page) => p.getByRole('button', { name: /^Edit map: / })

const pickMap = async (p: Page) => {
  await mapFilter(p).click()
  await p.getByRole('option', { name: /^Haven/ }).click()
}

const pickSeason = async (p: Page) => {
  await p.getByRole('button', { name: /^Edit games: / }).click()
  await p.getByRole('button', { name: /^Season 2025/ }).click()
}

const TEAM = '/teams/cloud9'

export const APP = {
  name: 'Vantage',
  team: 'cloud9',
  opponent: 'sentinels',
  teamPath: TEAM,
  routes: [
    TEAM,
    `${TEAM}/operator`,
    `${TEAM}/utility`,
    `${TEAM}/economy`,
    `${TEAM}/players`,
    `${TEAM}/habits`,
    `${TEAM}/maps`,
    `${TEAM}/matchup`,
    `${TEAM}/report`,
    `${TEAM}/forecast`,
    '/accuracy',
    '/about',
    '/terms',
    '/privacy',
  ],
  redirects: [
    ['/summary', TEAM],
    ['/sheet', `${TEAM}/report`],
    ['/method', '/accuracy'],
    [`${TEAM}/veto`, `${TEAM}/maps`],
  ],
  tools: ['Weapons', 'Utility', 'Economy', 'Match report'],
  percentAllowlist: [] as string[],
  unusedEndpoints: {} as Record<string, string>,
  anyPage: `${TEAM}/players`,
  mapPage: `${TEAM}/utility`,
  report: {
    path: '/report',
    url: `${TEAM}/report`,
    board: {
      button: 'Veto and comps',
      rows: ['Map bans', 'Map picks'],
      names: ['Bind', 'Haven'],
      type: 'ha',
    },
  },
  filters: [
    { name: 'season', path: `${TEAM}/operator`, param: 'window', act: pickSeason },
    { name: 'map', path: `${TEAM}/operator`, param: 'map', act: pickMap },
  ],
}
