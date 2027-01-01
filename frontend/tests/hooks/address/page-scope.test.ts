import { renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { MapRecord } from '@/api/generated'
import { rankPageMaps, topMap, topOverviewMap, useOpponentMaps } from '@/hooks/address/page-scope'

const answer = vi.hoisted(() => ({ value: undefined as unknown }))

vi.mock('@/api/generated', () => ({
  useFilterValues: () => ({ data: answer.value }),
  useOverview: () => ({ data: undefined }),
}))
vi.mock('@/hooks/data/use-teams', () => ({
  useRouteTeam: () => 'a',
  usePageSearch: () => ({ window: '2025' }),
}))

describe('useOpponentMaps', () => {
  it('is ready on any answer but verified on a 200 only', () => {
    answer.value = { status: 429, data: {} }
    const failed = renderHook(() => useOpponentMaps()).result.current
    expect([failed.ready, failed.verified]).toEqual([true, false])
    answer.value = {
      status: 200,
      data: { opponents: [{ value: 'b', games: 3, detail: 0, by_map: [] }] },
    }
    const good = renderHook(() => useOpponentMaps()).result.current
    expect([good.ready, good.verified]).toEqual([true, true])
    expect(good.maps.get('b')).toBe(3)
  })
})

const record = (map: string, rounds: number, maps: number, detail = maps) =>
  ({
    map,
    rounds: { total: rounds },
    maps: { total: maps },
    detail,
  }) as unknown as MapRecord

describe('topMap', () => {
  it('takes the map with the most maps played', () => {
    expect(topOverviewMap([record('a', 100, 3), record('b', 300, 9), record('c', 200, 5)])).toBe(
      'b',
    )
  })

  it('prefers the map with the most maps that have round detail', () => {
    expect(
      topOverviewMap([record('a', 0, 10, 0), record('b', 0, 3, 2), record('c', 0, 5, 1)]),
    ).toBe('b')
  })

  it('falls back to maps played when no map has round detail', () => {
    expect(topOverviewMap([record('a', 0, 3, 0), record('b', 0, 9, 0)])).toBe('b')
  })

  it('breaks a tie by map name', () => {
    expect(
      topMap(
        new Map([
          ['lotus', 4],
          ['ascent', 4],
          ['bind', null],
        ]),
      ),
    ).toBe('ascent')
  })

  it('is undefined with no maps', () => {
    expect(topOverviewMap([])).toBeUndefined()
  })
})

describe('rankPageMaps', () => {
  it('ranks the maps met against an opponent by their counts', () => {
    const met = {
      by_map: [
        { value: 'ascent', games: 2 },
        { value: 'lotus', games: 5 },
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
