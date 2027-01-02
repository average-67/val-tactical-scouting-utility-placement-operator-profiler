import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, expect, it, vi } from 'vitest'

const page = vi.hoisted(() => ({ now: {} as Record<string, unknown> }))
const { show, open } = vi.hoisted(() => ({ show: vi.fn(), open: vi.fn() }))

vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, children, ...rest }: { to: string; children: ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}))
vi.mock('@/hooks/address/use-match-page', () => ({
  useMatchPage: () => ({ team: 'c9', q: {}, show, open, tab: 'match', ...page.now }),
}))
vi.mock('@/hooks/address/use-links', () => ({
  useLinks: () => ({
    team: (slug: string) => ({ to: `/teams/${slug}` }),
    match: (key: string, on?: string | number) => ({ to: `/match/${key}/${on}` }),
  }),
}))
vi.mock('@/hooks/data/use-teams', () => ({
  useTeamList: () => ({ name: (s: string) => s.toUpperCase(), options: [] }),
  useTeamOption: (slug: string) =>
    slug === 'gone' ? undefined : { name: slug.toUpperCase(), tag: slug },
}))
vi.mock('@/components/page-head/page-head', () => ({
  Status: ({ pending }: { pending: boolean }) => <p>{pending ? 'loading' : 'failed'}</p>,
}))
vi.mock('@/components/teams/team-badge', () => ({ TeamBadge: () => null }))
vi.mock('@/components/match/parts', () => {
  const part = (text: string, ofGame?: boolean) => ({
    mark: 'ban',
    lead: '',
    sub: '',
    ofGame,
    Body: () => <p>{text}</p>,
  })
  return {
    RESULT: { mark: 'ban', choose: 'ban', lead: '', sub: '' },
    GameNames: ({ games }: { games: { id: string }[] }) => games.map((g) => g.id).join(' and '),
    useGameLook: ({ game }: { game?: { id: string } }) =>
      game ? { stats: [{ label: `Look ${game.id}`, value: '13:7' }] } : {},
    tileOf: (g: { id: string }) => ({ key: g.id, name: `Tile ${g.id}`, image: null }),
    PARTS: {
      draft: part('the draft'),
      players: part('the players'),
      timeline: part('the timeline', true),
    },
  }
})

vi.mock('@/components/match/calls', () => ({ OurCalls: () => <p>the calls</p> }))

import { MatchBody } from '@/components/match/match-body'
import { APP } from '@/lib/game/app'
import { unitOf } from '@/lib/stats/shapes'

const ONE = unitOf(1, APP.unit)

const ok = { isPending: false, data: { status: 200 } }
const games = [
  { id: '1', won: true, detail: true },
  { id: '2', won: false, detail: true },
]
const s = {
  key: 'k',
  opponent: 'nrg',
  won: true,
  date: '2025-01-02',
  event: 'Cup',
  score: { count: 2, total: 3 },
  games,
}
const heads = () => screen.queryAllByRole('heading').map((h) => h.textContent!.split('Press a')[0])

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
}

afterEach(() => {
  cleanup()
  show.mockClear()
  open.mockClear()
})

it('shows the result and the three parts in one order', () => {
  page.now = { match: 'k', q: ok, s, game: games[0] }
  render(<MatchBody />)
  expect(heads()).toEqual(['Result', 'Choose a ' + ONE, 'Picks and bans', 'Replay', 'Players'])
  expect(screen.getByText('2:1').closest('p')!.textContent).toBe('C9 won 2:1')
  expect(screen.getByText('C9 won 1.')).toBeTruthy()
  expect(screen.getByText('NRG won 2.')).toBeTruthy()
  expect(screen.getByText('Look 1')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'NRG' }).getAttribute('href')).toBe('/teams/nrg')
  expect(screen.getAllByText('Tile 1')).toHaveLength(2)
  expect(screen.getByText(/^Only 2\/3/)).toBeTruthy()
})

it('has a tab of its own for what we called', () => {
  page.now = { match: 'k', q: ok, s, game: games[0] }
  const { rerender } = render(<MatchBody />)
  fireEvent.click(screen.getByRole('button', { name: 'What we called' }))
  expect(open).toHaveBeenCalledWith('calls')
  page.now = { ...page.now, tab: 'calls' }
  rerender(<MatchBody />)
  expect(screen.getByText('the calls')).toBeTruthy()
  expect(screen.queryByText('the draft')).toBeNull()
})

it('marks the chosen tile and asks for another one', () => {
  page.now = { match: 'k', q: ok, s, game: games[1] }
  render(<MatchBody />)
  const [first, second] = screen.getAllByRole('button', { name: /Tile/ })
  expect(second.getAttribute('aria-pressed')).toBe('true')
  fireEvent.click(first)
  expect(show).toHaveBeenCalledWith('1')
})

it('says when the chosen game is not in the match, and shows no parts', () => {
  page.now = { match: 'k', q: ok, s }
  render(<MatchBody />)
  expect(heads()).toEqual(['Result', 'Choose a ' + ONE])
  expect(screen.queryByText(/^Look/)).toBeNull()
  expect(screen.getByText(/^The chosen .* is not in the data for this match\.$/)).toBeTruthy()
})

it('says when the match is not in the data, or none is chosen', () => {
  page.now = { match: 'x', q: ok }
  const { rerender } = render(<MatchBody />)
  expect(heads()).toEqual(['This match is not in the data'])
  expect(screen.getByRole('link', { name: 'Start' }).getAttribute('href')).toBe('/teams/c9')
  page.now = {}
  rerender(<MatchBody />)
  expect(heads()).toEqual(['No match chosen'])
})

it('waits for the matches, and says when they do not come', () => {
  page.now = { match: 'k', q: { isPending: true } }
  const { rerender } = render(<MatchBody />)
  expect(screen.getByText('loading')).toBeTruthy()
  page.now = { match: 'k', q: { isPending: false, data: { status: 500 } } }
  rerender(<MatchBody />)
  expect(screen.getByText('failed')).toBeTruthy()
})

it('opens the game that has the replay, not only its match', () => {
  const matches = [
    {
      key: 'n',
      games: [
        { detail: false, map: 'bind' },
        { detail: true, map: 'lotus' },
      ],
    },
  ]
  const q = { isPending: false, data: { status: 200, data: { matches } } }
  page.now = { match: 'k', q, s, game: { id: '1', detail: false } }
  render(<MatchBody />)
  const link = screen.getByRole('link', { name: 'Open the newest match with one' })
  expect(link.getAttribute('href')).toBe('/match/n/lotus')
})
