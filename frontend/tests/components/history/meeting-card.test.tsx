import { cleanup, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import type { HistorySeries } from '@/api/generated'

vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, children, ...rest }: { to: string; children: ReactNode }) => (
    <a href={to} aria-label={(rest as { 'aria-label'?: string })['aria-label']}>
      {children}
    </a>
  ),
}))
vi.mock('@/hooks/data/use-teams', () => ({
  useTeamList: () => ({ name: (slug: string) => slug.toUpperCase(), options: [] }),
}))

import { MeetingCard } from '@/components/history/meeting-card'

const played = (map: string, won: boolean | null, picked_by: string | null) => ({
  map,
  won,
  picked_by,
  score: { count: won ? 13 : 10, total: 23 },
  agents: ['omen', 'raze'],
})
const series = (games: object[]) =>
  ({
    key: 'a',
    opponent: 'nrg',
    won: false,
    date: '2025-01-02',
    event: 'Cup',
    score: { count: 1, total: 3 },
    games,
  }) as unknown as HistorySeries
const GO = { to: '/match' } as never
const squares = () => screen.getAllByRole('listitem')

afterEach(cleanup)

it('opens the match and has a square for each map, on the picture of the first', () => {
  const { container } = render(
    <MeetingCard
      s={series([played('lotus', false, 'opponent'), played('icebox', true, 'team')])}
      go={GO}
      team="c9"
    />,
  )
  const link = screen.getByRole('link', { name: /^1:2\s*Lost\s*, 2 Jan 2025, Cup/ })
  expect(link.getAttribute('href')).toBe('/match')
  expect(screen.getByRole('list', { name: 'Maps' })).toBeTruthy()
  expect(squares().map((square) => square.textContent)).toEqual(['L', 'W'])
  expect(container.querySelector('img')?.getAttribute('src')).toContain('lotus')
})

it('says on a square which map it was, who picked it, the rounds and the agents', () => {
  render(
    <MeetingCard
      s={series([
        played('lotus', false, 'opponent'),
        played('icebox', true, 'team'),
        played('split', false, 'both'),
        played('haven', null, null),
      ])}
      team="c9"
    />,
  )
  expect(squares().map((square) => square.dataset.tip)).toEqual([
    'Lotus\nLost, picked by NRG\n10:13\nTheir agents: Omen, Raze',
    'Icebox\nWon, picked by C9\n13:10\nTheir agents: Omen, Raze',
    'Split\nLost, decider\n10:13\nTheir agents: Omen, Raze',
    'Haven\n10:13\nTheir agents: Omen, Raze',
  ])
  expect(squares().at(-1)!.textContent).toBe('?')
})

it('has no picture for a map it does not know', () => {
  const { container } = render(<MeetingCard s={series([played('new', true, null)])} team="c9" />)
  expect(container.querySelector('img')).toBeNull()
})
