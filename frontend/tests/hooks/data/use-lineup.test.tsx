import { renderHook } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { useLineup } from '@/hooks/data/use-lineup'

vi.mock('@/api/generated', () => ({
  usePlayers: () => ({ data: { status: 200, data: { players: [{ name: 'Caps' }] } } }),
}))
vi.mock('@/hooks/address/use-links', () => ({
  useLinks: () => ({ player: (name: string) => ({ to: `/players/${name}` }) }),
}))
vi.mock('@/hooks/data/use-teams', () => ({ useRouteTeam: () => 'a', usePageSearch: () => ({}) }))

it('only a player of the lineup has a page to open', () => {
  const { player } = renderHook(() => useLineup()).result.current
  expect(player('Caps')).toEqual({ to: '/players/Caps' })
  expect(player('Zven')).toBeUndefined()
})
