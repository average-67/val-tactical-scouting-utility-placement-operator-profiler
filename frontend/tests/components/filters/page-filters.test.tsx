import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { type FilterKey, PageFilters } from '@/components/filters/page-filters'

const state = vi.hoisted(() => ({
  search: {} as Record<string, unknown>,
  navigate: vi.fn(),
  lineup: [] as { name: string }[],
  vs: undefined as string | undefined,
}))

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => state.navigate }))
vi.mock('@/hooks/data/use-lineup', () => ({ useLineup: () => ({ lineup: state.lineup }) }))
vi.mock('@/lib/nav/carry', () => ({ useCarry: () => state.vs }))
vi.mock('@/hooks/data/use-teams', () => ({
  useRouteTeam: () => 'cloud9',
  usePageSearch: () => state.search,
  useTab: () => 'operator',
  useTeamList: () => ({ list: [], name: (slug: string) => slug.toUpperCase() }),
}))

const row = (value: string) => ({ value, games: 9 })
const FILTERS = {
  window: { key: 'all' },
  games: 91,
  seasons: [row('2026')],
  events: [],
  patches: [],
  players: [row('OXY'), row('neT')],
  agents: ['jett', 'raze', 'cypher', 'omen'].map(row),
  maps: [row('haven'), { value: 'lotus', games: 18 }],
  opponents: [{ value: 'nrg', games: 8, detail: 8 }],
}

vi.mock('@/api/generated', async (real) => ({
  ...(await real<object>()),
  useFilterValues: () => ({ data: { status: 200, data: FILTERS }, isLoading: false }),
}))

Element.prototype.scrollIntoView ??= () => {}
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeEach(() => {
  state.search = {}
  state.lineup = []
  state.vs = undefined
  state.navigate.mockClear()
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
})

const open = (keys: FilterKey[], name: RegExp) => {
  render(<PageFilters keys={keys} />)
  fireEvent.click(screen.getByRole('button', { name }))
  return within(screen.getByRole('dialog'))
}
const asked = () => state.navigate.mock.lastCall?.[0].search

it('lists the players first, then the agents under their role', () => {
  const who = open(['player', 'agent'], /^Edit players: All/)
  expect(who.getAllByRole('group').map((g) => g.textContent?.replaceAll('9', ''))).toEqual([
    'AllOXYneT',
    'All duelistsJettRaze',
    'Omen',
    'Cypher',
  ])
  expect(who.getByText('Duelists')).toBeTruthy()
})

it('picks a whole role with one press, and drops one agent out of it', () => {
  state.search = { agent: 'cypher' }
  const who = open(['player', 'agent'], /^Edit players: Cypher/)
  fireEvent.click(who.getByRole('button', { name: 'All duelists' }))
  expect(asked().agent).toBe('cypher,jett,raze')
})

it('names a whole role, and drops one agent out of it', () => {
  state.search = { agent: 'jett,raze' }
  const who = open(['player', 'agent'], /^Edit players: Duelists/)
  fireEvent.click(who.getByRole('button', { name: /^Jett/ }))
  expect(asked().agent).toBe('raze')
  fireEvent.click(who.getByRole('button', { name: 'All duelists' }))
  expect(asked().agent).toBeUndefined()
})

it('holds one player or one agent where a page asks who holds the gun', () => {
  state.search = { player: 'OXY' }
  const who = open(['holder'], /^Edit players: OXY/)
  fireEvent.click(who.getByRole('button', { name: /^neT/ }))
  expect(asked()).toEqual({ player: 'neT', agent: undefined })
  fireEvent.click(who.getByRole('button', { name: /^Jett/ }))
  expect(asked()).toEqual({ player: undefined, agent: 'jett' })
})

it('puts the opponent among the games', () => {
  state.search = { against: 'nrg' }
  const games = open(['against'], /^Edit games: Only vs NRG/)
  fireEvent.click(
    within(games.getByRole('group', { name: 'Opponent' })).getByRole('button', { name: 'All' }),
  )
  expect(asked()).toEqual({ against: undefined })
})

it('never offers the scouted team as its own opponent', () => {
  state.vs = 'cloud9'
  const games = open(['against'], /^Edit games: All/)
  expect(games.queryByRole('button', { name: /Only vs/ })).toBeNull()
})

it('says that the page can be read for one map, and picks it', () => {
  const maps = open(['map'], /^Edit map: All/)
  expect(maps.getAllByRole('option').map((b) => b.textContent)).toEqual([
    'All',
    'Lotus18 maps',
    'Haven9 maps',
  ])
  fireEvent.click(maps.getByRole('option', { name: /Lotus/ }))
  expect(asked().map).toBe('lotus')
})

it('shows a picked agent who has no games here, so that it can be taken out', () => {
  state.search = { agent: 'sage' }
  const who = open(['player', 'agent'], /^Edit players: Sage/)
  fireEvent.click(who.getByRole('button', { name: /^Sage/ }))
  expect(asked().agent).toBeUndefined()
})

it('offers the last lineup only, without players who have left', () => {
  state.lineup = [{ name: 'OXY' }]
  const who = open(['player'], /^Edit players: All/)
  expect(who.getByRole('button', { name: /^OXY/ })).toBeTruthy()
  expect(who.queryByRole('button', { name: /^neT/ })).toBeNull()
})

it('keeps the count of a picked player outside the lineup', () => {
  state.search = { player: 'OXY' }
  state.lineup = [{ name: 'neT' }]
  const who = open(['holder'], /^Edit players: OXY/)
  expect(who.getByRole('button', { name: /^OXY/ }).textContent).toBe('OXY9')
})

it('clears every filter at once, and keeps the opponent and the weapon', () => {
  state.search = { window: '2026', map: 'lotus', side: 'attacker', vs: 'nrg', weapon: 'odin' }
  render(<PageFilters keys={['map', 'side']} />)
  fireEvent.click(screen.getByRole('button', { name: 'Clear all' }))
  expect(asked()).toEqual({ vs: 'nrg', weapon: 'odin' })
})
