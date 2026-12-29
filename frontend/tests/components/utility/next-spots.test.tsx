import { renderHook } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { Spot } from '@/api/generated'
import { useNextSpots } from '@/components/utility/utility-sections'
import type { UtilityView } from '@/components/utility/utility-data'

const ability = vi.hoisted(() => vi.fn((name: string, map?: string) => ({ to: `${name}/${map}` })))

vi.mock('@/hooks/use-links', () => ({ useLinks: () => ({ ability }) }))
vi.mock('@/hooks/use-accuracy', () => ({ useAccuracyRows: () => ({ row: () => undefined }) }))

const spot = (name: string, count: number) =>
  ({
    agent: 'killjoy',
    ability: name,
    side: 'defender',
    callout: 'A Main',
    players: ['Bob'],
    rounds: { count, total: 20 },
    median_s: null,
    league: { count: 1, total: 20 },
  }) as unknown as Spot

it('opens the next ability with the filters of the page', () => {
  const v = {
    team: 'c9',
    map: 'lotus',
    rows: ['alarmbot', 'turret'].map((name) => ({ ability: name, cls: 'placeable' })),
    agent: [],
    player: [],
    spotsOut: { spots: [spot('alarmbot', 15), spot('turret', 10)] },
  } as unknown as UtilityView
  const { result } = renderHook(() => useNextSpots(v))
  expect(result.current.map((x) => x.call.page)).toEqual([{ to: 'turret/lotus' }])
})
