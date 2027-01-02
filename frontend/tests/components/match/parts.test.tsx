import { cleanup, render, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { HistoryMap, HistoryRound, HistorySeries, MapPlayer, ReplayOut } from '@/api/generated'

const data = vi.hoisted(() => ({
  theirs: {} as { pending?: boolean; s?: unknown },
  replay: undefined as unknown,
  game: { pending: false, one: undefined as unknown, res: undefined as unknown },
}))
type LinkProps = {
  to: string
  params: { team: string }
  search: Record<string, unknown>
  children?: ReactNode
}

vi.mock('@/hooks/address/use-place', () => ({ useCountry: () => undefined }))
vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => () => {},
  Link: ({ to, params, search, children, ...rest }: LinkProps) => {
    const query = new URLSearchParams(JSON.parse(JSON.stringify(search))).toString()
    return (
      <a href={`${to.replace('$team', params.team)}?${query}`} {...rest}>
        {children}
      </a>
    )
  },
}))
vi.mock('@/hooks/data/use-teams', () => ({
  useTeamList: () => ({
    name: (s: string) => s.toUpperCase(),
    options: [{ slug: 'c9' }, { slug: 'nrg' }],
  }),
  usePageSearch: () => ({ window: 'all' }),
  useRouteTeam: () => 'c9',
  useTab: () => 'match',
  useTeamOption: () => ({}),
}))
vi.mock('@/hooks/address/use-carried-search', () => ({ useCarriedSearch: () => ({ vs: 'g2' }) }))
vi.mock('@/hooks/data/use-lineup', async () => (await import('../../helpers/lineup-mock')).everyone)
vi.mock('@/hooks/data/use-their-match', () => ({ useTheirMatch: () => data.theirs }))
vi.mock('@/components/teams/team-badge', () => ({ TeamBadge: () => null }))
vi.mock('@/hooks/data/use-accuracy', () => ({ useAccuracyRows: () => ({ row: () => undefined }) }))
vi.mock('@/hooks/data/use-one-game', () => ({
  useGame: () => data.game,
  useRound: () => ({ pending: false, one: undefined }),
}))
vi.mock('@/api/generated', async (load) => ({
  ...(await load<typeof import('@/api/generated')>()),
  useHistory: () => ({ data: { status: 200, data: { matches: [] } } }),
  useReplay: () => ({ isPending: false, data: { status: 200, data: data.replay } }),
}))

import { OurCalls } from '@/components/match/calls'
import { PARTS, useGameLook } from '@/components/match/parts'
import { Hero } from '@/components/shared/cards/hero'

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
  detail: true,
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
  stage: 'Playoffs',
  best_of: 3,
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

it('draws the fights of both teams on the chosen map and links players and agents', () => {
  show('players')
  const ours = screen.getByRole('list', { name: 'Kills, deaths and assists of C9' })
  const theirs = screen.getByRole('list', { name: 'Kills, deaths and assists of NRG' })
  const [net, oxy] = within(ours).getAllByRole('listitem')
  expect(net.textContent).toBe('26146neTOmen')
  expect(net.dataset.tip).toBe('neT\n20 rounds\nDamage a round: 150')
  expect(oxy.textContent).toContain('OXYJett')
  expect(within(ours).getByRole('link', { name: 'Omen' }).getAttribute('href')).toBe(
    '/teams/c9/players?window=all&map=haven&agent=omen',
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
  expect(screen.getByText('Only the agents of C9 are in the data.')).toBeTruthy()
  expect(screen.getByText('Only the agents of NRG are in the data.')).toBeTruthy()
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
  expect(screen.getAllByRole('listitem')[0].dataset.tip).toBe('Banned by NRG')
  expect(screen.getAllByText('NRG')).toHaveLength(1)
  expect(screen.getByText('Decider')).toBeTruthy()
})

function Look({ s }: { s: HistorySeries }) {
  const look = useGameLook({ s, game: s.games[0], team: 'c9' })
  return <Hero mark="crosshair" title="End" name="C9" {...look} />
}

it('puts the score, the first kills and the best player of each team in the hero', () => {
  const duel = { player: 'neT', against: 's0m', kills: 3, deaths: 2 }
  const duels = [
    { ...duel, first_kills: 8, first_deaths: 5 },
    { ...duel, player: 'OXY', first_kills: 4, first_deaths: 3 },
  ] as HistoryMap['duels']
  const haven = map(1, 'haven', { picked_by: 'opponent', duels })
  render(<Look s={match({ games: [haven] })} />)
  expect(screen.getByText('On Haven').nextSibling!.textContent).toBe('13:7picked by NRG')
  expect(screen.getByText('First kills').nextSibling!.textContent).toBe('60%12/20 rounds')
  expect(href('neT')).toContain('/teams/c9/players?')
  expect(screen.getByText('26 kills')).toBeTruthy()
  expect(href('s0m')).toContain('/teams/nrg/players?')
  cleanup()
  data.theirs = {}
  render(<Look s={match({ games: [map(1, 'haven', { players: [], picked_by: 'both' })] })} />)
  expect(screen.getByText('On Haven').nextSibling!.textContent).toBe('13:7decider')
  expect(screen.queryByText('First kills')).toBeNull()
  expect(screen.queryByText(/kills$/)).toBeNull()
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

it('shows the agents we called for a match without a recorded veto', () => {
  data.replay = {
    key: 'k',
    date: '2025-01-01',
    opponent: 'nrg',
    hit: { count: 0, total: 0 },
    steps: [],
    maps: [
      {
        game_number: 1,
        map: 'haven',
        agents: [{ player: 'OXY', played: 'jett', shown: ['raze'], hit: false }],
      },
    ],
  } satisfies ReplayOut
  render(<OurCalls s={match({ replay: true })} game={match().games[0]} team="c9" />)
  expect(screen.getByAltText('raze')).toBeTruthy()
  expect(screen.queryByTestId('replay-steps')).toBeNull()
  expect(screen.queryByText('First name')).toBeNull()
})

it('says when the replay of a map does not load', () => {
  show('timeline')
  expect(screen.getByText('Could not load this. Try again.')).toBeTruthy()
})
