import { renderHook } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { useCarryOpponent } from '@/hooks/address/use-carry-opponent'
import { useCarry } from '@/lib/nav/carry'

const page: { vs?: string } = {}
vi.mock('@/hooks/data/use-teams', () => ({
  usePageSearch: () => page,
  useTeamOption: (slug?: string) => (slug === 'g2' ? { slug } : undefined),
}))

it('takes the opponent of a shared link along, and only a team there is', () => {
  page.vs = 'g2'
  const { rerender } = renderHook(() => useCarryOpponent())
  expect(useCarry.getState().vs).toBe('g2')
  page.vs = 'nobody'
  rerender()
  page.vs = undefined
  rerender()
  expect(useCarry.getState().vs).toBe('g2')
})
