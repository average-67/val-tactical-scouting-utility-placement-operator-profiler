import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'

vi.mock('@tanstack/react-router', () => ({ useMatch: () => ({ fullPath: '/teams/$team/' }) }))
vi.mock('@/components/app/sidebar-context', () => ({ useOpponent: () => undefined }))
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
import { Verdict } from '@/components/shared/layout'

it('shows the team figures after the text on Start, for the window that answered', () => {
  const { container, rerender } = render(<PageHead />)
  expect(screen.getByText('figures of all')).toBeTruthy()
  rerender(<PageHead scope={{ window: '2025' }} sub="Start here" />)
  expect(container.querySelector('[data-head]')?.textContent).toBe('{ A }Start herefigures of 2025')
  rerender(<PageHead scrim />)
  expect(screen.queryByText(/figures of/)).toBeNull()
})

it('puts the answer of the page under the heading, in place of the sub line', () => {
  const { container } = render(
    <>
      <PageHead title="Players" sub="Pick a player." />
      <Verdict line={{ lead: 'OXY leads the team.', rest: '12/20 maps' }} empty="" />
    </>,
  )
  const head = container.querySelector('[data-head]')
  expect(head?.contains(screen.getByText('OXY leads the team.'))).toBe(true)
  expect(screen.getByText('Pick a player.').parentElement?.className).toContain(':hidden')
  expect(document.title).toBe('Players | A | Vantage')
})

it('says how many of the played maps have round detail, on a page that counts only those', () => {
  const { rerender } = render(<PageHead detail />)
  expect(screen.getByText('21 of 27 maps have round detail')).toBeTruthy()
  rerender(<PageHead detail map="haven" />)
  expect(screen.getByText('8 of 14 maps have round detail')).toBeTruthy()
  rerender(<PageHead detail map="lotus" />)
  expect(screen.queryByText(/round detail/)).toBeNull()
  state.search = { against: 'nrg' }
  rerender(<PageHead detail />)
  expect(screen.queryByText(/round detail/)).toBeNull()
})
