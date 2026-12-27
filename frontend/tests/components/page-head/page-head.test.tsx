import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'

vi.mock('@tanstack/react-router', () => ({ useMatch: () => ({ fullPath: '/teams/$team/' }) }))
vi.mock('@/components/app/sidebar-context', () => ({ useCarriedSearch: () => ({}) }))
vi.mock('@/components/errors/error-notice', () => ({ ErrorNotice: () => null }))
vi.mock('@/components/filters/page-filters', () => ({ PageFilters: () => null }))
vi.mock('@/components/page-head/head-art', () => ({ HeadArt: () => null }))
vi.mock('@/components/app/winter/scenes', () => ({ HeadWinter: () => null }))
vi.mock('@/components/page-head/heading', () => ({ Heading: () => null }))
vi.mock('@/components/page-head/team-kpis', () => ({
  TeamKpis: (p: { window?: string }) => <p>figures of {p.window}</p>,
}))
vi.mock('@/hooks/use-teams', () => ({
  useScouting: () => ({ slug: 'a', team: { slug: 'a', name: 'A' }, window: 'all' }),
  useRouteTeam: () => 'a',
  usePageSearch: () => state.search,
  useTeamList: () => ({ name: (s: string) => s }),
}))

const maps = [
  { map: 'haven', detail: 8, maps: { count: 5, total: 14 } },
  { map: 'lotus', detail: 13, maps: { count: 6, total: 13 } },
]
const state = vi.hoisted(() => ({ search: {} as { against?: string } }))
vi.mock('@/api/generated', async (real) => ({
  ...(await real<object>()),
  useOverview: () => ({ data: { status: 200, data: { maps } } }),
}))

import { PageHead } from '@/components/page-head/page-head'

it('shows the team figures for the window that answered, on every team page', () => {
  const { rerender } = render(<PageHead />)
  expect(screen.getByText('figures of all')).toBeTruthy()
  rerender(<PageHead scope={{ window: '2025', games: 5 }} />)
  expect(screen.getByText('figures of 2025')).toBeTruthy()
  expect(screen.getByText('Season 2025, 5 maps')).toBeTruthy()
  rerender(<PageHead scope={{ window: 'all', games: 1 }} side="defender" />)
  expect(screen.getByText('All games, Defence only, 1 map')).toBeTruthy()
  rerender(<PageHead scrim />)
  expect(screen.queryByText(/figures of/)).toBeNull()
})

it('says how many of the played maps have round detail, on a page that counts only those', () => {
  const scope = { window: 'all', games: 21 }
  const { rerender } = render(<PageHead detail scope={scope} />)
  expect(screen.getByText('All games, 27 maps, 21 with round detail')).toBeTruthy()
  rerender(<PageHead detail map="haven" scope={{ window: 'all', games: 8 }} />)
  expect(screen.getByText('All games, 14 maps, 8 with round detail')).toBeTruthy()
  rerender(<PageHead detail map="lotus" scope={{ window: 'all', games: 13 }} />)
  expect(screen.getByText('All games, 13 maps')).toBeTruthy()
  state.search = { against: 'nrg' }
  rerender(<PageHead detail scope={{ window: 'all', games: 3 }} />)
  expect(screen.getByText('All games, 3 maps')).toBeTruthy()
})
