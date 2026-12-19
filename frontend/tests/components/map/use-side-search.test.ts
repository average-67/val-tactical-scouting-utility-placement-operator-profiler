import { renderHook } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { useSideSearch } from '@/components/map/use-side-search'

const navigate = vi.fn()
vi.mock('@tanstack/react-router', () => ({ useNavigate: () => navigate }))

const searchAfter = (side: string, before: Record<string, unknown> = {}) => {
  navigate.mockClear()
  renderHook(() => useSideSearch()).result.current(side)
  const { to, search } = navigate.mock.calls[0][0]
  return { to, next: search(before) }
}

it('sets the chosen side on the current page', () => {
  expect(searchAfter('attacker', { map: 'bind' })).toEqual({
    to: '.',
    next: { map: 'bind', side: 'attacker' },
  })
})

it('clears the side for both sides', () => {
  expect(searchAfter('both', { side: 'defender' }).next).toEqual({ side: undefined })
})
