import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { HistoryParams, HistorySeries } from '@/api/generated'

const asked = vi.hoisted(() => vi.fn())
const url = await vi.hoisted(async () => {
  const { create } = await import('zustand')
  return create<Record<string, unknown>>(() => ({}))
})
type Go = { search: object | ((now: object) => object) }
type MatchRowProps = { go: (string | undefined)[] }
const go = ({ search }: Go) =>
  url.setState(typeof search === 'function' ? search(url.getState()) : search, true)
const game = (game_number: number) => ({
  game_number,
  date: '2025-01-01',
  map: 'lotus',
  agents: [],
  their_agents: [],
})
const series = (opponent: string, won: boolean | null) =>
  ({
    key: opponent,
    opponent,
    won,
    date: '2025-01-01',
    score: { count: 1, total: 2 },
    event: 'Cup',
    games: [game(1), game(2)],
  }) as unknown as HistorySeries
const byWindow: Record<string, HistorySeries[]> = {
  all: [series('b', true), series('c', false), series('d', null)],
  cup: [series('c', false)],
}

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => go }))
vi.mock('@/api/generated', async (original) => ({
  ...(await original<object>()),
  useTeams: () => ({}),
  useHistory: (_team: string, p: HistoryParams) => {
    asked(p)
    const matches = byWindow[p.window ?? 'all'].filter(
      (s) => !p.opponent || s.opponent === p.opponent,
    )
    return { isPending: false, data: { status: 200, data: { matches } } }
  },
}))
vi.mock('@/hooks/use-teams', () => ({
  useTeamList: () => ({ name: (s: string) => `team ${s}`, options: [] }),
  usePageSearch: () => url(),
}))
vi.mock('@/components/filters/select', () => ({
  Select: (p: { label: string; value: string; onChange: (v: string) => void }) => (
    <input aria-label={p.label} value={p.value} onChange={(e) => p.onChange(e.target.value)} />
  ),
}))
vi.mock('@/hooks/use-links', () => ({
  useLinks: () => ({ match: (...asked: unknown[]) => asked }),
}))
vi.mock('@/components/history/match-row', () => ({
  MatchRow: ({ go }: MatchRowProps) => go.filter(Boolean).join(' on '),
}))

import { HistoryList } from '@/components/history/history-list'

beforeEach(() => url.setState({}, true))
afterEach(cleanup)

const rows = () => screen.queryAllByRole('listitem').map((r) => r.textContent)

it('drops its own filters when the window changes', () => {
  const { rerender } = render(<HistoryList team="a" window="all" title="Recent" />)
  fireEvent.change(screen.getByLabelText('Opponent'), { target: { value: 'b' } })
  expect(rows()).toEqual(['b'])
  rerender(<HistoryList team="a" window="cup" title="Recent" />)
  expect(rows()).toEqual(['c'])
})

it('puts the filters in the address', () => {
  render(<HistoryList team="a" window="all" title="Recent" />)
  fireEvent.change(screen.getByLabelText('Opponent'), { target: { value: 'c' } })
  expect(url.getState()).toMatchObject({ matchVs: 'c' })
  fireEvent.click(screen.getByRole('button', { name: 'Clear all' }))
  expect(Object.values(url.getState()).some(Boolean)).toBe(false)
})

it('reads the filters of a shared address and drops one it does not know', () => {
  url.setState({ matchVs: 'c', matchMap: 'never played' }, true)
  render(<HistoryList team="a" window="all" title="Recent" />)
  expect(rows()).toEqual(['c'])
  expect(
    screen.getByText('No series with Never played in this window, so that filter is off.'),
  ).toBeTruthy()
})

it('opens a match on the map the list is cut to', () => {
  url.setState({ matchVs: 'c', matchMap: 'lotus' }, true)
  render(<HistoryList team="a" window="all" title="Recent" />)
  expect(rows()).toEqual(['c on lotus'])
})

it('takes no filter from the address where it shows none', () => {
  url.setState({ matchVs: 'c' }, true)
  render(<HistoryList team="a" window="all" title="Recent" filters={false} />)
  expect(rows()).toEqual(['b', 'c', 'd'])
})

it('leaves the record out where the page does not want it', () => {
  render(<HistoryList team="a" window="all" title="Recent" record={false} />)
  expect(screen.queryByText(/^Won/)).toBeNull()
})

it('counts a series without a winner for neither team', () => {
  render(<HistoryList team="a" window="all" title="Recent" />)
  expect(screen.getByText(/^Won/).textContent).toBe('Won 50% (1/2 series)')
})

it('lists only the games of a pinned spot, against the opponent of the page', () => {
  asked.mockClear()
  render(
    <HistoryList
      team="a"
      window="all"
      opponent="c"
      map="lotus"
      games={[{ date: '2025-01-01', opponent: 'c', game_number: 2 }]}
      title="Maps with this cast"
    />,
  )
  expect(rows()).toEqual(['c on lotus'])
  expect(asked.mock.calls.every(([p]) => p.opponent === 'c')).toBe(true)
  expect(screen.getByText(/^Won/).textContent).toBe('Won 0% (0/1 series)')
})

it('shows the latest six until all are asked for', () => {
  byWindow.long = Array.from('abcdefg', (o) => series(o, true))
  render(<HistoryList team="a" window="long" title="Recent" />)
  expect(rows()).toHaveLength(6)
  fireEvent.click(screen.getByRole('button', { name: 'Show all 7' }))
  expect(rows()).toHaveLength(7)
})
