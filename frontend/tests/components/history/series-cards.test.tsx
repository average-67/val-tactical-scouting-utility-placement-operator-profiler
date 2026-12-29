import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import type { HistorySeries } from '@/api/generated'

type LinkProps = { to: string; search?: object; children?: ReactNode }

vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, search, children, ...rest }: LinkProps) => (
    <a href={`${to}?${new URLSearchParams(Object.entries(search ?? {}))}`} {...rest}>
      {children}
    </a>
  ),
}))
vi.mock('@/hooks/use-teams', () => ({
  useTeamList: () => ({
    name: (s: string) => s.toUpperCase(),
    options: [{ slug: 'nrg', tag: 'NRG' }],
  }),
}))
vi.mock('@/hooks/use-links', () => ({
  useLinks: () => ({
    team: (slug: string) => ({ to: `/teams/${slug}` }),
    match: (match: string) => ({ to: '/match', search: { match } }),
  }),
}))
vi.mock('@/components/teams/team-badge', () => ({ TeamBadge: () => null }))
vi.mock('@/components/history/series-art', () => ({ SeriesArt: () => null }))

import { SeriesCards } from '@/components/history/series-cards'

const series = (key: string, opponent = 'nrg') =>
  ({
    key,
    opponent,
    won: false,
    date: '2025-01-02',
    event: 'Cup',
    score: { count: 1, total: 3 },
    games: [],
  }) as unknown as HistorySeries
const hrefs = () => screen.getAllByRole('link').map((a) => a.getAttribute('href'))

afterEach(cleanup)

it('opens the match from the card and the other team from its name', () => {
  render(<SeriesCards matches={[series('a')]} />)
  const card = screen.getByRole('link', { name: 'NRG, lost 1:2, 2 Jan 2025, Cup' })
  expect(card.getAttribute('href')).toBe('/match?match=a')
  expect(screen.getByRole('link', { name: 'NRG' }).getAttribute('href')).toBe('/teams/nrg?')
})

it('gives no link to a team that is not in the data', () => {
  render(<SeriesCards matches={[series('a', 'gone')]} />)
  expect(hrefs()).toEqual(['/match?match=a'])
})

it('opens each match where the list says', () => {
  const linkOf = (s: HistorySeries) =>
    ({ to: '/match', search: { match: s.key, on: 'x' } }) as never
  render(<SeriesCards matches={[series('a', 'gone')]} linkOf={linkOf} />)
  expect(hrefs()).toEqual(['/match?match=a&on=x'])
})

it('shows the latest five until all are asked for', () => {
  render(<SeriesCards matches={['a', 'b', 'c', 'd', 'e', 'f'].map((k) => series(k, 'gone'))} />)
  expect(hrefs()).toHaveLength(5)
  fireEvent.click(screen.getByRole('button', { name: 'Show all 6' }))
  expect(hrefs()).toHaveLength(6)
})
