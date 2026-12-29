import { cleanup, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { NoDetail } from '@/components/teams/no-detail'

type LinkProps = { to: string; params: { team: string }; children: ReactNode }

vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, params, children }: LinkProps) => (
    <a href={to.replace('$team', params.team)}>{children}</a>
  ),
  useLocation: () => 'economy',
}))
vi.mock('@/components/page-head/page-head', () => ({ PageHead: () => null }))
vi.mock('@/hooks/use-carried-search', () => ({ useCarriedSearch: () => ({}) }))
vi.mock('@/hooks/use-teams', () => ({
  usePageSearch: () => ({}),
  useTeamList: () => ({ name: (slug: string) => slug }),
}))

afterEach(cleanup)

it('sends the reader to Start by a real link', () => {
  render(<NoDetail team="t1" />)
  expect(screen.getByRole('link', { name: 'Go to Start' }).getAttribute('href')).toBe('/teams/t1')
})
