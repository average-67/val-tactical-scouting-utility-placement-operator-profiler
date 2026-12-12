import type { Page } from '@playwright/test'

/** What differs between the two apps; the specs next to this file are shared. */
const pickMap = async (p: Page) => {
  await p.getByRole('button', { name: /^Map:/ }).click()
  await p.getByRole('listbox', { name: 'Map' }).getByRole('option').nth(1).click()
}

export const APP = {
  name: 'Roundbook',
  team: 'cloud9',
  opponent: 'sentinels',
  // Every page in the side navigation.
  routes: ['/', '/operator', '/maps/utility', '/report', '/overview', '/players', '/habits', '/veto', '/spots', '/counters', '/matchup', '/sheet', '/method', '/about'],
  tools: ['Operator', 'Utility'],
  // Percentages with no x/n beside them, and why. Empty: none are allowed.
  percentAllowlist: [] as string[],
  // Endpoints no page calls on purpose, with the reason.
  unusedEndpoints: {
    'GET /api/teams/{team}/sheet.pdf': 'The report is printed from the browser; the server PDF is being removed from the backend.',
  } as Record<string, string>,
  // Any report page, for the checks that need one.
  anyPage: '/report',
  mapPage: '/spots',
  report: { path: '/sheet', board: { button: 'Veto and comps', rows: ['Map bans', 'Map picks'], names: ['Bind', 'Haven'], type: 'ha' } },
  // Filters that change the API call: one per kind, on a page that has them.
  filters: [
    { name: 'window', path: '/spots', param: 'window', act: (p: Page) => p.getByRole('button', { name: /^All games/ }).click() },
    {
      name: 'map',
      path: '/spots',
      param: 'map',
      act: async (p: Page) => {
        await p.getByRole('button', { name: /^Map:/ }).click()
        await p.getByRole('listbox', { name: 'Map' }).getByRole('option').nth(1).click()
      },
    },
    { name: 'map (operator)', path: '/operator', param: 'map', act: pickMap },
    { name: 'map (players)', path: '/players', param: 'map', act: pickMap },
  ],
}
