import { renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { MapRecord } from '@/api/generated'
import { rankPageMaps, topMap, topOverviewMap, useOpponentMaps } from '@/hooks/page-scope'

const answer = vi.hoisted(() => ({ value: undefined as unknown }))

vi.mock('@/api/generated', () => ({
  useFilterValues: () => ({ data: answer.value }),
  useOverview: () => ({ data: undefined }),
}))
vi.mock('@/hooks/use-teams', () => ({
  useRouteTeam: () => 'a',
  usePageSearch: () => ({ window: '2025' }),
}))

describe('useOpponentMaps', () => {
  it('is ready on any answer but verified on a 200 only', () => {
    answer.value = { status: 429, data: {} }
    const failed = renderHook(() => useOpponentMaps()).result.current
    expect([failed.ready, failed.verified]).toEqual([true, false])
    answer.value = { status: 200, data: { opponents: [{ value: 'b', maps: 3, by_map: [] }] } }
    const good = renderHook(() => useOpponentMaps()).result.current
    expect([good.ready, good.verified]).toEqual([true, true])
    expect(good.maps.get('b')).toBe(3)
  })
})

const record = (map: string, rounds: number, maps: number) =>
  ({ map, rounds: { total: rounds }, maps: { total: maps } }) as unknown as MapRecord

describe('topMap', () => {
  it('ranks the overview maps by rounds', () => {
    expect(topOverviewMap([record('a', 100, 9), record('b', 300, 3), record('c', 200, 5)])).toBe(
      'b',
    )
  })

  it('falls back to the played count when no rounds are known', () => {
    expect(
      topMap(
        new Map([
          ['a', 2],
          ['b', 7],
          ['c', null],
        ]),
        new Map(),
      ),
    ).toBe('b')
  })

  it('is undefined with no maps', () => {
    expect(topOverviewMap([])).toBeUndefined()
  })
})

describe('rankPageMaps', () => {
  it('ranks the maps met against an opponent by their counts', () => {
    const met = {
      by_map: [
        { value: 'ascent', maps: 2 },
        { value: 'lotus', maps: 5 },
      ],
    }
    expect(rankPageMaps('x', met, undefined).top).toBe('lotus')
  })

  it('reads nothing without an opponent or an overview', () => {
    expect(rankPageMaps(undefined, undefined, undefined)).toEqual({
      played: new Map(),
      top: undefined,
    })
  })
})
