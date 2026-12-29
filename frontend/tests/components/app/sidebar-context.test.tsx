import { render, renderHook, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { expect, it, vi } from 'vitest'
import { SidebarContext } from '@/components/app/sidebar-context'
import { useCarriedSearch } from '@/hooks/use-carried-search'

const filters = vi.hoisted(() => ({ value: undefined as unknown }))
const page = vi.hoisted(() => ({ search: {} }))

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: { children: ReactNode }) => <a href="/">{children}</a>,
  useLocation: () => undefined,
  useMatches: () => [],
}))
vi.mock('@/api/generated', async (original) => ({
  ...(await original<typeof import('@/api/generated')>()),
  useFilterValues: () => ({ data: filters.value }),
}))
vi.mock('@/hooks/use-teams', () => ({
  usePageSearch: () => page.search,
  useTeamList: () => ({ options: [] }),
}))
vi.mock('@/components/ui/sidebar', () => ({
  SidebarGroup: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}))

it('counts maps only once the filters answer is in', () => {
  const { rerender } = render(<SidebarContext team="a" />)
  expect(screen.queryByText(/maps played/)).toBeNull()
  filters.value = { status: 200, data: { games: 12, maps: [], opponents: [] } }
  rerender(<SidebarContext team="a" />)
  expect(screen.getByText('12 maps played')).toBeTruthy()
})

it('takes only the map and the next opponent along to another page', () => {
  page.search = {
    window: '2025',
    side: 'attacker',
    player: 'OXY',
    against: 'g2',
    gone: 'icebox',
    from: '/matchup',
    map: 'haven',
    vs: 'nrg',
  }
  expect(renderHook(() => useCarriedSearch('c9', true)).result.current).toEqual({
    map: 'haven',
    vs: 'nrg',
  })
  expect(renderHook(() => useCarriedSearch('nrg', true)).result.current.vs).toBeUndefined()
})
