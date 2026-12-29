import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { HistoryMap, HistoryRound, HistorySeries, MapPlayer } from '@/api/generated'

const url = await vi.hoisted(async () => {
  const { create } = await import('zustand')
  return create<Record<string, unknown>>(() => ({}))
})
const page = vi.hoisted(() => ({ tab: 'start' }))
type Go = { search: object | ((now: object) => object) }
const go = ({ search }: Go) =>
  url.setState(typeof search === 'function' ? search(url.getState()) : search, true)
type LinkProps = {
  to: string
  params: { team: string }
  search: Record<string, unknown>
  hash?: string
  children?: ReactNode
}

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => go,
  Link: ({ to, params, search, hash, children, ...rest }: LinkProps) => {
    const query = new URLSearchParams(JSON.parse(JSON.stringify(search))).toString()
    return (
      <a href={`${to.replace('$team', params.team)}?${query}${hash ? `#${hash}` : ''}`} {...rest}>
        {children}
      </a>
    )
  },
}))
vi.mock('@/hooks/use-teams', () => ({
  useTeamList: () => ({ name: (s: string) => s.toUpperCase(), options: [] }),
  usePageSearch: () => url(),
  useTab: () => page.tab,
}))
vi.mock('@/components/app/sidebar-context', () => ({
  useCarriedSearch: () => ({ map: 'lotus', vs: 'g2' }),
}))
vi.mock('@/components/teams/team-badge', () => ({ TeamBadge: () => null }))

import { SeriesDetail } from '@/components/history/series-row'

const player = (name: string, agent: string, kills: number): MapPlayer => ({
  name,
  agent,
  kills,
  deaths: 14,
  assists: 6,
  rounds: 20,
  damage: 3000,
})
const round: HistoryRound = {
  number: 1,
  winner: 'team',
  side: 'attacker',
  ended: 'defuse',
  chance_before: null,
  winner_chance_before: null,
  turning: false,
}
const map = (game_number: number, name: string, rest: Partial<HistoryMap> = {}): HistoryMap => ({
  game_number,
  map: name,
  date: '2025-01-01',
  won: true,
  score: { count: 13, total: 20 },
  picked_by: null,
  agents: ['jett', 'omen'],
  their_agents: ['sova'],
  rounds: [round],
  players: [player('neT', 'omen', 26), player('OXY', 'jett', 11)],
  duels: [],
  utility: [{ ability: 'dark-cover', agent: 'omen', casts: 40, rounds: { count: 20, total: 20 } }],
  ...rest,
})
const match = (rest: Partial<HistorySeries> = {}): HistorySeries => ({
  key: 'k',
  date: '2025-01-01',
  event: 'Cup',
  opponent: 'nrg',
  score: { count: 1, total: 2 },
  won: null,
  replay: false,
  review: false,
  veto: [],
  games: [map(1, 'haven'), map(2, 'icebox', { won: false, utility: [], their_agents: ['kayo'] })],
  ...rest,
})
const show = (s: HistorySeries) => render(<SeriesDetail s={s} team="c9" />)
const hrefs = () => screen.getAllByRole('link').map((a) => a.getAttribute('href'))

beforeEach(() => url.setState({ window: 'all' }, true))
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  page.tab = 'start'
})

it('lists each player on each map and opens the player from a cell', () => {
  show(match())
  expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual([
    'Map',
    'OXY',
    'neT',
  ])
  const [, haven] = screen.getAllByRole('row')
  const cell = within(haven).getByRole('link', { name: /26 \/ 14 \/ 6/ })
  expect(cell.getAttribute('href')).toBe('/teams/c9/players?map=haven&vs=g2&window=all&player=neT')
  expect(cell.dataset.tip).toContain('150 damage a round, 20 rounds')
})

it('takes the map and the next opponent along from a name and a ban', () => {
  show(match({ veto: [{ step: 1, who: 'opponent', kind: 'ban', map: 'bind' }] }))
  expect(hrefs()).toContain('/teams/c9/players?map=lotus&vs=g2&window=all&player=OXY')
  expect(hrefs()).toContain('/teams/c9/veto?window=all&vs=g2#bind')
})

it('goes up to the new numbers when a tile is pressed on the utility page itself', () => {
  const up = vi.fn()
  vi.stubGlobal('scrollTo', up)
  show(match())
  fireEvent.click(screen.getByRole('link', { name: /Dark cover/ }))
  expect(up).not.toHaveBeenCalled()
  cleanup()
  page.tab = 'utility'
  show(match())
  fireEvent.click(screen.getByRole('link', { name: /Dark cover/ }))
  expect(up).toHaveBeenCalledWith(0, 0)
})

it('shows the first map until another one is pressed', () => {
  show(match())
  expect(screen.getByRole('heading', { name: 'Rounds on Haven' })).toBeTruthy()
  expect(hrefs()).toContain(
    '/teams/c9/utility?map=haven&vs=g2&window=all&ability=dark-cover&against=nrg',
  )
  const icebox = screen.getByRole('button', { name: 'Icebox, lost 13:7' })
  expect(icebox.getAttribute('aria-pressed')).toBe('false')
  fireEvent.click(icebox)
  expect(icebox.getAttribute('aria-pressed')).toBe('true')
  expect(screen.getByRole('heading', { name: 'Rounds on Icebox' })).toBeTruthy()
  expect(url.getState().matchOn).toBe('icebox')
  expect(screen.queryByText(/used most/)).toBeNull()
})

it('draws the picks and bans only where they were recorded', () => {
  show(match())
  expect(screen.queryByText('Picks and bans')).toBeNull()
  cleanup()
  show(
    match({
      veto: [
        { step: 1, who: 'opponent', kind: 'ban', map: 'bind' },
        { step: 2, who: 'both', kind: 'decider', map: 'haven' },
      ],
    }),
  )
  const bind = screen.getByRole('link', { name: 'Bind Ban: NRG banned Bind' })
  expect(bind.dataset.tip).toContain('NRG banned Bind')
  expect(screen.getByText('Decider')).toBeTruthy()
})

it('names the agents of a team whose players were not recorded', () => {
  show(match({ games: [map(1, 'haven', { players: [], utility: [], rounds: [] })] }))
  expect(screen.getByRole('heading', { name: 'Maps' })).toBeTruthy()
  expect(screen.getByRole('heading', { name: 'Agents on Haven' })).toBeTruthy()
  expect(screen.getByText('C9 played')).toBeTruthy()
  expect(screen.getByText('NRG played')).toBeTruthy()
})
