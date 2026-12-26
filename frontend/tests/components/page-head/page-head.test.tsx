import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'

vi.mock('@tanstack/react-router', () => ({ useMatch: () => ({ fullPath: '/teams/$team/' }) }))
vi.mock('@/components/app/sidebar-context', () => ({ useCarriedSearch: () => ({}) }))
vi.mock('@/components/errors/error-notice', () => ({ ErrorNotice: () => null }))
vi.mock('@/components/filters/page-filters', () => ({ PageFilters: () => null }))
vi.mock('@/components/page-head/head-art', () => ({ HeadArt: () => null }))
vi.mock('@/components/page-head/heading', () => ({ Heading: () => null }))
vi.mock('@/components/page-head/team-kpis', () => ({
  TeamKpis: (p: { window?: string }) => <p>figures of {p.window}</p>,
}))
vi.mock('@/hooks/use-teams', () => ({
  useScouting: () => ({ slug: 'a', team: { slug: 'a', name: 'A' } }),
  useTeamList: () => ({ name: (s: string) => s }),
}))

import { PageHead } from '@/components/page-head/page-head'

it('shows the team figures only for a window that answered', () => {
  const { rerender } = render(<PageHead kpis />)
  expect(screen.queryByText(/figures of/)).toBeNull()
  rerender(<PageHead kpis scope={{ window: '2025', games: 5 }} />)
  expect(screen.getByText('figures of 2025')).toBeTruthy()
  expect(screen.getByText('Season 2025, 5 maps')).toBeTruthy()
  rerender(<PageHead scope={{ window: 'all', games: 1 }} side="defender" />)
  expect(screen.getByText('All games, Defence only, 1 map')).toBeTruthy()
})
