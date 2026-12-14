import { renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { sameCut, useYourTeamOff } from './page-scope'

const f = {
  windows: [
    { value: '2025', games: 41, also: ['all'] },
    { value: 'patches-11.00-11.00', games: 41 },
    { value: '2024', games: 20 },
    { value: 'patches-10.00-10.00', games: 20 },
  ],
}

describe('sameCut', () => {
  it('is true for one name and for names the API lists as the same maps', () => {
    expect(sameCut(f, '2025', '2025')).toBe(true)
    expect(sameCut(f, 'all', '2025')).toBe(true)
    expect(sameCut(f, '2025', 'all')).toBe(true)
  })

  it('is false for two different windows with the same map count', () => {
    expect(sameCut(f, '2025', 'patches-11.00-11.00')).toBe(false)
    expect(sameCut(f, '2024', 'patches-10.00-10.00')).toBe(false)
  })

  it('is false without a window name', () => {
    expect(sameCut(f, undefined, '2025')).toBe(false)
  })
})

const answer = vi.hoisted(() => ({ value: undefined as unknown }))

vi.mock('@/api/generated', () => ({
  useFilterValues: () => ({ data: answer.value }),
  useOverview: () => ({ data: undefined }),
}))
vi.mock('@/components/scout/use-teams', () => ({
  useRouteTeam: () => 'a',
  usePageSearch: () => ({ window: '2025' }),
}))

describe('useYourTeamOff', () => {
  it('is ready on any answer but verified on a 200 only', () => {
    answer.value = { status: 429, data: {} }
    const failed = renderHook(() => useYourTeamOff()).result.current
    expect([failed.ready, failed.verified]).toEqual([true, false])
    answer.value = { status: 200, data: { teams_with_maps: [] } }
    const good = renderHook(() => useYourTeamOff()).result.current
    expect([good.ready, good.verified]).toEqual([true, true])
  })
})
