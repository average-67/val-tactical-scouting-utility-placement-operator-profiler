import { renderHook } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { useTeamList } from '@/hooks/data/use-teams'

const TEAMS = vi.hoisted(() => [
  { slug: 'a', name: 'A', tag: 'A', all_games: 1, series: { count: 0, total: 0 } },
])

vi.mock('@/api/generated', () => ({
  useTeams: () => ({ data: { status: 200, data: TEAMS } }),
}))

it('builds the options of one list once, for every component that asks', () => {
  const first = renderHook(() => useTeamList()).result.current.options
  expect(renderHook(() => useTeamList()).result.current.options).toBe(first)
})
