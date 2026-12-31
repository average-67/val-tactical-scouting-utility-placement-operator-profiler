import { act, renderHook } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'

const url = vi.hoisted(() => ({ search: {} as Record<string, unknown> }))
type Go = { search: (now: object) => Record<string, unknown> }

vi.mock('@tanstack/react-router', () => ({
  useNavigate:
    () =>
    ({ search }: Go) => {
      url.search = search(url.search)
    },
}))
vi.mock('@/hooks/data/use-teams', () => ({ usePageSearch: () => url.search }))

import { useChoice } from '@/hooks/address/use-pick'

const WHEN = [
  ['any', 'Any time'],
  ['early', '0 to 20 s'],
] as const
const choice = (usual?: 'any' | 'early') =>
  renderHook(() => useChoice('when', WHEN, usual)).result.current
const choose = (value: 'any' | 'early') => {
  const [, set] = choice()
  act(() => set(value))
}

beforeEach(() => {
  url.search = { map: 'haven' }
})

it('keeps a choice in the address and leaves the usual one out', () => {
  expect(choice()[0]).toBe('any')
  choose('early')
  expect(url.search).toEqual({ map: 'haven', when: 'early' })
  expect(choice()[0]).toBe('early')
  choose('any')
  expect(url.search).toEqual({ map: 'haven' })
})

it('falls back to the usual choice on a value it does not know', () => {
  url.search = { when: 'never' }
  expect(choice()[0]).toBe('any')
  expect(choice('early')[0]).toBe('early')
})

it('keeps two choices made before the page is drawn again', () => {
  const [, first] = choice()
  const second = renderHook(() => useChoice('kind', [['smoke', 'Smokes']], 'smoke')).result.current
  act(() => {
    first('early')
    second[1]('smoke')
  })
  expect(url.search).toMatchObject({ map: 'haven', when: 'early' })
})
