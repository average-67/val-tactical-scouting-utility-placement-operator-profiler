import type { Page } from '@playwright/test'

export const sidebarMap = (p: Page) => p.getByRole('link', { name: /^(Choose a|Change the) map/ })

const pickMap = async (p: Page) => {
  await sidebarMap(p).click()
  await p.getByRole('heading', { name: 'Choose the map' }).waitFor()
  await p
    .getByRole('main')
    .getByRole('button', { name: /^Haven/ })
    .click()
}

const pickSeason = async (p: Page) => {
  await p.getByRole('button', { name: /^Edit season: / }).click()
  await p
    .getByRole('listbox')
    .getByRole('option', { name: /^Season 2025/ })
    .click()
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
    `${TEAM}/veto`,
    `${TEAM}/matchup`,
    `${TEAM}/report`,
    '/accuracy',
    '/about',
    '/terms',
    '/privacy',
  ],
  redirects: [
    ['/summary', TEAM],
    ['/sheet', `${TEAM}/report`],
    ['/method', '/accuracy'],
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
