import { renderHook } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { useAccuracyRows } from '@/hooks/data/use-accuracy'

vi.mock('@/api/generated', () => ({
  useAccuracy: () => ({
    isPending: false,
    data: {
      status: 200,
      data: {
        rows: [],
        habits: [
          { habit: 'pace', side: 'attacker', result: 'holds_up' },
          { habit: 'trade', side: null, result: 'holds_up' },
        ],
      },
    },
  }),
}))

it('never uses a test over both sides for one side', () => {
  const { habitRow } = renderHook(() => useAccuracyRows()).result.current
  expect(habitRow('pace', 'attacker')).toEqual({ kind: 'habit.pace.attacker', result: 'holds_up' })
  expect(habitRow('trade')).toEqual({ kind: 'habit.trade', result: 'holds_up' })
  expect(habitRow('trade', 'attacker')).toBeUndefined()
})
