import { act, renderHook } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { Weapon } from '@/api/generated'

const kills = vi.hoisted(() => ({
  all: { vandal: 40, phantom: 20 },
  cup: { vandal: 15, phantom: 3 },
}))

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => () => {} }))
vi.mock('@/api/generated', async (original) => ({
  ...(await original<object>()),
  useMapsOperator: () => ({}),
  useMapsFights: (_team: string, p: { window: keyof typeof kills }) => ({
    data: {
      status: 200,
      data: {
        cells: Object.entries(kills[p.window]).map(([weapon, total]) => ({
          weapon,
          kind: 'kill',
          side: 'attacker',
          count: { count: 1, total },
          by: [],
        })),
      },
    },
  }),
}))

import { useGunMap } from '@/components/operator/use-gun-map'

it('keeps the picked gun in a new window, unless it has too few kills there', () => {
  const base = { team: 'a', map: 'haven', weapon: Weapon.operator, thin: true }
  const { result, rerender } = renderHook(useGunMap, { initialProps: { ...base, window: 'all' } })
  expect(result.current.gun).toBe('vandal')
  act(() => result.current.pick('phantom'))
  expect(result.current.gun).toBe('phantom')
  rerender({ ...base, window: 'cup' })
  expect(result.current.gun).toBe('vandal')
  rerender({ ...base, window: 'all' })
  expect(result.current.gun).toBe('phantom')
})
