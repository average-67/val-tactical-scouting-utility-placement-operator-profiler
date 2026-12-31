import { act, renderHook } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { useCarriedSearch } from '@/hooks/address/use-carried-search'
import { carryOpponent } from '@/lib/nav/carry'

const page = vi.hoisted(() => ({ search: {} as { vs?: string; map?: string } }))

vi.mock('@tanstack/react-router', () => ({
  useMatches: ({ select }: { select: (m: object[]) => unknown }) => select([page]),
}))
vi.mock('@/hooks/data/use-teams', () => ({ usePageSearch: () => page.search }))

const opponent = (shown = false) =>
  renderHook(() => useCarriedSearch('g2', shown)).result.current.vs

beforeEach(() => {
  page.search = {}
  act(() => carryOpponent('cloud9'))
})

it('keeps the opponent on a page that does not name one', () => {
  expect(opponent()).toBe('cloud9')
  page.search = { map: 'haven' }
  expect(opponent()).toBe('cloud9')
})

it('shows what the page itself names, also when that is nobody', () => {
  page.search = { vs: 'nrg' }
  expect(opponent(true)).toBe('nrg')
  page.search = { vs: undefined }
  expect(opponent(true)).toBeUndefined()
})

it('never sets a team against itself', () => {
  act(() => carryOpponent('g2'))
  expect(opponent()).toBeUndefined()
})

it('takes only the next opponent along to another page', () => {
  page.search = { map: 'haven', vs: 'nrg' }
  expect(renderHook(() => useCarriedSearch('c9', true)).result.current).toEqual({ vs: 'nrg' })
})
