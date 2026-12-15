import type { Page } from '@playwright/test'
import { openFilters } from './helpers'

const pickMap = async (p: Page, inPanel = true) => {
  if (inPanel) await openFilters(p)
  await p.getByRole('button', { name: /^Map:/ }).click()
  await p.getByRole('listbox', { name: 'Map' }).getByRole('option').nth(1).click()
}

const TEAM = '/teams/cloud9'

export const APP = {
  name: 'Roundbook',
  team: 'cloud9',
  opponent: 'sentinels',
  teamPath: TEAM,
  routes: [
    TEAM,
    `${TEAM}/operator`,
    `${TEAM}/utility`,
    `${TEAM}/overview`,
    `${TEAM}/players`,
    `${TEAM}/habits`,
    `${TEAM}/veto`,
    `${TEAM}/spots`,
    `${TEAM}/counters`,
    `${TEAM}/matchup`,
    `${TEAM}/report`,
    '/accuracy',
    '/about',
  ],
  redirects: [
    ['/summary', TEAM],
    ['/sheet', `${TEAM}/report`],
    ['/method', '/accuracy'],
  ],
  tools: ['Operator', 'Utility', 'Economy', 'Match report'],
  percentAllowlist: [] as string[],
  unusedEndpoints: {} as Record<string, string>,
  anyPage: `${TEAM}/players`,
  mapPage: `${TEAM}/spots`,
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
    {
      name: 'window',
      path: `${TEAM}/spots`,
      param: 'window',
      act: async (p: Page) =>
        (await openFilters(p)).getByRole('button', { name: /^All games/ }).click(),
    },
    {
      name: 'map',
      path: `${TEAM}/spots`,
      param: 'map',
      act: (p: Page) => pickMap(p, false),
    },
    { name: 'map (operator)', path: `${TEAM}/operator`, param: 'map', act: pickMap },
    { name: 'map (players)', path: `${TEAM}/players`, param: 'map', act: pickMap },
  ],
}
