import type { Page } from '@playwright/test'
import { openFilters } from './helpers'

/** What differs between the two apps; the specs next to this file are shared. */
// On a page where the map is optional it sits in the Filters panel; where it is required it is in the page.
const pickMap = async (p: Page, inPanel = true) => {
  if (inPanel) await openFilters(p)
  await p.getByRole('button', { name: /^Map:/ }).click()
  await p.getByRole('listbox', { name: 'Map' }).getByRole('option').nth(1).click()
}

export const APP = {
  name: 'Roundbook',
  team: 'cloud9',
  opponent: 'sentinels',
  // Every page in the side navigation.
  routes: ['/', '/operator', '/maps/utility', '/overview', '/players', '/habits', '/veto', '/spots', '/counters', '/matchup', '/report', '/accuracy', '/about'],
  // Old addresses and where they lead.
  redirects: [['/summary', '/'], ['/sheet', '/report'], ['/method', '/accuracy']],
  tools: ['Operator', 'Utility'],
  // Percentages with no x/n beside them, and why. Empty: none are allowed.
  percentAllowlist: [] as string[],
  // Endpoints no page calls on purpose, with the reason.
  unusedEndpoints: {
  } as Record<string, string>,
  // Any report page, for the checks that need one.
  anyPage: '/players',
  mapPage: '/spots',
  report: { path: '/report', board: { button: 'Veto and comps', rows: ['Map bans', 'Map picks'], names: ['Bind', 'Haven'], type: 'ha' } },
  // Filters that change the API call: one per kind, on a page that has them.
  filters: [
    { name: 'window', path: '/spots', param: 'window', act: async (p: Page) => (await openFilters(p)).getByRole('button', { name: /^All games/ }).click() },
    {
      name: 'map',
      path: '/spots',
      param: 'map',
      act: (p: Page) => pickMap(p, false),
    },
    { name: 'map (operator)', path: '/operator', param: 'map', act: pickMap },
    { name: 'map (players)', path: '/players', param: 'map', act: pickMap },
  ],
}
