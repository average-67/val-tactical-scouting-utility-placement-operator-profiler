import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import type { HistorySeries } from '@/api/generated'

type LinkProps = { to: string; search?: object; children?: ReactNode }

vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, search, ...rest }: LinkProps) => (
    <a
      href={`${to}?${new URLSearchParams(Object.entries(search ?? {}))}`}
      {...rest}
      {...{ activeOptions: undefined }}
    />
  ),
}))
vi.mock('@/hooks/data/use-teams', () => ({
  useTeamList: () => ({
    name: (s: string) => s.toUpperCase(),
    options: [{ slug: 'nrg', tag: 'NRG' }],
  }),
}))
vi.mock('@/hooks/address/use-links', () => ({
  useLinks: () => ({ team: (slug: string) => ({ to: `/teams/${slug}` }) }),
}))
vi.mock('@/components/teams/team-badge', () => ({ TeamBadge: () => null }))

import { MatchRow } from '@/components/history/match-row'

const series = (opponent: string) =>
  ({
    key: 'a',
    opponent,
    won: false,
    date: '2025-01-02',
    event: 'Cup',
    score: { count: 1, total: 3 },
    games: [],
  }) as unknown as HistorySeries
const GO = { to: '/match', search: { match: 'a' } } as never
const hrefs = () => screen.getAllByRole('link').map((a) => a.getAttribute('href'))

afterEach(cleanup)

it('opens the match from the row and the other team from its name', () => {
  render(<MatchRow s={series('nrg')} go={GO} />)
  const row = screen.getByRole('link', { name: 'NRG, lost 1:2, 2 Jan 2025, Cup' })
  expect(row.getAttribute('href')).toBe('/match?match=a')
  expect(screen.getByRole('link', { name: 'NRG' }).getAttribute('href')).toBe('/teams/nrg?')
})

it('gives no link to a team that is not in the data', () => {
  render(<MatchRow s={series('gone')} go={GO} />)
  expect(hrefs()).toEqual(['/match?match=a'])
})

it('is one button where it picks the match on this page', () => {
  const onPick = vi.fn()
  render(<MatchRow s={series('nrg')} onPick={onPick} on />)
  expect(screen.queryByRole('link')).toBeNull()
  fireEvent.click(screen.getByRole('button', { pressed: true }))
  expect(onPick).toHaveBeenCalledOnce()
})

it('gives the news of the date to the keyboard on the row link', () => {
  render(<MatchRow s={series('nrg')} go={GO} news="Roster change" />)
  const row = screen.getByRole('link', { name: 'NRG, lost 1:2, 2 Jan 2025, Roster change, Cup' })
  expect(row.closest<HTMLElement>('[data-tip]')?.dataset.tip).toBe('Roster change')
})
