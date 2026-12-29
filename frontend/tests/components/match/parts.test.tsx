import { cleanup, render, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { HistoryMap, HistoryRound, HistorySeries, MapPlayer, ReplayOut } from '@/api/generated'

const data = vi.hoisted(() => ({
  theirs: {} as { pending?: boolean; s?: unknown },
  replay: undefined as unknown,
}))
type LinkProps = {
  to: string
  params: { team: string }
  search: Record<string, unknown>
  children?: ReactNode
}

vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, params, search, children, ...rest }: LinkProps) => {
    const query = new URLSearchParams(JSON.parse(JSON.stringify(search))).toString()
    return (
      <a href={`${to.replace('$team', params.team)}?${query}`} {...rest}>
        {children}
      </a>
    )
  },
}))
vi.mock('@/hooks/use-teams', () => ({
  useTeamList: () => ({
    name: (s: string) => s.toUpperCase(),
    options: [{ slug: 'c9' }, { slug: 'nrg' }],
  }),
  usePageSearch: () => ({ window: 'all' }),
  useRouteTeam: () => 'c9',
  useTab: () => 'match',
  useTeamOption: () => ({}),
}))
vi.mock('@/hooks/use-carried-search', () => ({ useCarriedSearch: () => ({ vs: 'g2' }) }))
vi.mock('@/hooks/use-lineup', async () => (await import('../lineup-mock')).everyone)
vi.mock('@/hooks/use-their-match', () => ({ useTheirMatch: () => data.theirs }))
vi.mock('@/components/teams/team-badge', () => ({ TeamBadge: () => null }))
vi.mock('@/hooks/use-accuracy', () => ({ useAccuracyRows: () => ({ row: () => undefined }) }))
vi.mock('@/api/generated', async (load) => ({
  ...(await load<typeof import('@/api/generated')>()),
  useHistory: () => ({ data: { status: 200, data: { matches: [] } } }),
  useReplay: () => ({ isPending: false, data: { status: 200, data: data.replay } }),
}))

import { OurCalls } from '@/components/match/calls'
import { PARTS } from '@/components/match/parts'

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
  games: [map(1, 'haven'), map(2, 'icebox', { won: false, utility: [], rounds: [] })],
  ...rest,
})
const show = (part: keyof typeof PARTS, s = match(), game = s.games[0]) => {
  const { Body } = PARTS[part]
  return render(<Body s={s} game={game} team="c9" />)
}
const href = (name: string | RegExp) => screen.getByRole('link', { name }).getAttribute('href')

beforeEach(() => {
  data.theirs = { s: match({ games: [map(1, 'haven', { players: [player('s0m', 'sova', 9)] })] }) }
  data.replay = undefined
})
afterEach(cleanup)

it('lists both teams by map, tints the chosen one and links players and agents', () => {
  show('players')
  const [ours, theirs] = screen.getAllByRole('table')
  expect(
    within(ours)
      .getAllByRole('columnheader')
      .map((h) => h.textContent),
  ).toEqual(['Map', 'OXY', 'neT'])
  const [, haven, icebox] = within(ours).getAllByRole('row')
  expect(haven.getAttribute('aria-current')).toBe('true')
  expect(icebox.getAttribute('aria-current')).toBeNull()
  expect(within(icebox).getByText('lost')).toBeTruthy()
  expect(within(haven).getByText('26 / 14 / 6').dataset.tip).toContain(
    '150 damage a round, 20 rounds',
  )
  expect(within(haven).getByRole('link', { name: 'Omen' }).getAttribute('href')).toBe(
    '/teams/c9/players?window=all&map=haven&agent=omen',
  )
  expect(within(haven).getByRole('link', { name: 'Haven' }).getAttribute('href')).toContain(
    'chosen=haven',
  )
  expect(within(theirs).getByRole('link', { name: 's0m' }).getAttribute('href')).toContain(
    '/teams/nrg/players?',
  )
  expect(href(/Dark cover/)).toContain('map=haven&against=nrg&ability=dark-cover')
})

it('says when the other team or a team without player rows is not in the data', () => {
  data.theirs = {}
  const bare = match({ games: [map(1, 'haven', { players: [], utility: [] })] })
  show('players', bare)
  expect(screen.queryByRole('table')).toBeNull()
  expect(screen.getByText(/assists of C9 are not in the data/)).toBeTruthy()
  expect(screen.getByText(/NRG is not in the data for this match/)).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Jett' })).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Sova' }).getAttribute('href')).toContain('/teams/nrg/')
  expect(screen.getByText('The utility of this map is not in the data.')).toBeTruthy()
})

it('draws the picks and bans with the map as a link, or says they are missing', () => {
  show('draft')
  expect(screen.getByText(/picks and bans of this match are not in the data/)).toBeTruthy()
  cleanup()
  show(
    'draft',
    match({
      veto: [
        { step: 1, who: 'opponent', kind: 'ban', map: 'bind' },
        { step: 2, who: 'both', kind: 'decider', map: 'haven' },
      ],
    }),
  )
  expect(href('Bind')).toContain('chosen=bind')
  expect(screen.getAllByRole('listitem')[0].dataset.tip).toBe('NRG banned Bind')
  expect(screen.getAllByRole('link', { name: /^NRG,/ })).toHaveLength(1)
  expect(screen.getByText('Decider')).toBeTruthy()
})

it('says when the rounds of the map are not in the data', () => {
  const s = match()
  show('timeline', s, s.games[1])
  expect(screen.getByText('The rounds of this map are not in the data.')).toBeTruthy()
})

it('shows our calls only for a match that has a replay, each name a link once', () => {
  render(<OurCalls s={match()} game={match().games[0]} team="c9" />)
  expect(screen.getByText(/We made no call for this match/)).toBeTruthy()
  cleanup()
  data.replay = {
    key: 'k',
    date: '2025-01-01',
    opponent: 'nrg',
    hit: { count: 1, total: 1 },
    steps: [
      {
        step: 1,
        who: 'team',
        kind: 'ban',
        shown: ['bind', 'lotus'],
        played: ['bind'],
        hit: true,
        running: { count: 1, total: 1 },
        verdict: 'habit',
      },
    ],
  } satisfies ReplayOut
  render(<OurCalls s={match({ replay: true })} game={match().games[0]} team="c9" />)
  expect(screen.getByLabelText('right')).toBeTruthy()
  expect(screen.getByText('C9 banned first')).toBeTruthy()
  expect(screen.getAllByRole('link', { name: 'Bind' })).toHaveLength(1)
  expect(href('Lotus')).toContain('chosen=lotus')
})
