import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { expect, it, vi } from 'vitest'
import { SidebarContext } from '@/components/app/sidebar-context'

const filters = vi.hoisted(() => ({ value: undefined as unknown }))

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
  usePageSearch: () => ({}),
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
