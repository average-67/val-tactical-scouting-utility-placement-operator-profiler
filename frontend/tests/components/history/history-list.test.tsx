import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { HistoryParams, HistorySeries } from '@/api/generated'

const asked = vi.hoisted(() => vi.fn())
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
}))
vi.mock('@/components/filters/filter-panel', () => ({
  Select: (p: { label: string; value: string; onChange: (v: string) => void }) => (
    <input aria-label={p.label} value={p.value} onChange={(e) => p.onChange(e.target.value)} />
  ),
}))
vi.mock('@/components/history/series-row', () => ({
  SeriesArt: () => null,
  SeriesDetail: ({ s }: { s: HistorySeries }) => <p>{s.games.map((m) => m.game_number).join()}</p>,
}))

import { HistoryList } from '@/components/history/history-list'

afterEach(cleanup)

const rows = () => screen.queryAllByText(/^team /).map((r) => r.textContent)

it('drops its own filters when the window changes', () => {
  const { rerender } = render(<HistoryList team="a" window="all" title="Recent" />)
  fireEvent.change(screen.getByLabelText('Opponent'), { target: { value: 'b' } })
  expect(rows()).toEqual(['team b'])
  rerender(<HistoryList team="a" window="cup" title="Recent" />)
  expect(rows()).toEqual(['team c'])
})

it('says a side does not cut the list', () => {
  render(<HistoryList team="a" window="all" title="Recent" bothSides />)
  expect(screen.getByText('Won 1 of 2 series, both sides')).toBeTruthy()
})

it('counts a series without a winner for neither team', () => {
  render(<HistoryList team="a" window="all" title="Recent" />)
  expect(screen.getByText('Won 1 of 2 series')).toBeTruthy()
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
  expect(rows()).toEqual(['team c'])
  fireEvent.click(screen.getByRole('button', { name: /team c/ }))
  expect(screen.getByText('2')).toBeTruthy()
  expect(asked.mock.calls.every(([p]) => p.opponent === 'c')).toBe(true)
  expect(screen.getByText('Won 0 of 1 series')).toBeTruthy()
})
