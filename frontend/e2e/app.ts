import type { Page } from '@playwright/test'
import { openFilters } from './helpers'

const pickMap = async (p: Page, inPanel = true) => {
  if (inPanel) await openFilters(p)
  await p.getByRole('button', { name: /^Map:/ }).click()
  await p.getByRole('listbox', { name: 'Map' }).getByRole('option').nth(1).click()
}

export const APP = {
  name: 'Roundbook',
  team: 'cloud9',
  opponent: 'sentinels',
  routes: ['/', '/operator', '/maps/utility', '/overview', '/players', '/habits', '/veto', '/spots', '/counters', '/matchup', '/report', '/accuracy', '/about'],
  redirects: [['/summary', '/'], ['/sheet', '/report'], ['/method', '/accuracy']],
  tools: ['Operator', 'Utility'],
  percentAllowlist: [] as string[],
  unusedEndpoints: {
  } as Record<string, string>,
  anyPage: '/players',
  mapPage: '/spots',
  report: { path: '/report', board: { button: 'Veto and comps', rows: ['Map bans', 'Map picks'], names: ['Bind', 'Haven'], type: 'ha' } },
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
