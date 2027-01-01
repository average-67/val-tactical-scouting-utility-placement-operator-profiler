import { renderHook } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { useLinks } from '@/hooks/address/use-links'
import type { Go } from '@/lib/nav/go'

const here = vi.hoisted(() => ({ tab: '', search: {} }))
vi.mock('@/hooks/data/use-teams', () => ({
  useRouteTeam: () => 'c9',
  usePageSearch: () => here.search,
  useTab: () => here.tab,
}))
vi.mock('@/hooks/address/use-carried-search', () => ({ useCarriedSearch: () => ({ vs: 'g2' }) }))

const on = (tab: string, search: object, of?: string) => {
  Object.assign(here, { tab, search })
  return renderHook(() => useLinks(of)).result.current
}
const chosenIn = (go: Go) => JSON.parse(JSON.stringify(go.search))

it('keeps what is chosen on the page itself', () => {
  const search = { window: '2025', side: 'attacker', player: 'OXY', agent: 'jett' }
  const links = on('utility', search)
  expect(chosenIn(links.ability('slow-orb'))).toEqual({ ...search, ability: 'slow-orb' })
})

it('takes only the window to another page', () => {
  const links = on('players', { window: '2025', player: 'OXY', map: 'bind' })
  expect(chosenIn(links.map('ascent'))).toEqual({ window: '2025', chosen: 'ascent' })
  expect(chosenIn(links.gun('vandal'))).toEqual({ window: '2025', weapon: 'vandal' })
})

it('starts anew on the same page of the other team', () => {
  const links = on('players', { window: '2025', player: 'OXY', agent: 'jett' }, 'g2')
  expect(links.player('leaf').params).toEqual({ team: 'g2' })
  expect(chosenIn(links.player('leaf'))).toEqual({ window: '2025', player: 'leaf' })
})

it('opens another team on the same games, and never against itself', () => {
  const links = on('players', { window: '2025' })
  expect(chosenIn(links.team('nrg'))).toEqual({ window: '2025', vs: 'g2' })
  expect(chosenIn(links.team('g2'))).toEqual({ window: '2025' })
})
