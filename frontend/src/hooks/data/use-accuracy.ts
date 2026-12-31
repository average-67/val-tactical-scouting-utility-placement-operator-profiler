import { once } from '@/lib/query/query'
import { useAccuracy } from '@/api/generated'
import type { AccuracyKind, AccuracyResult, AccuracyRow, HabitKey, Side } from '@/api/generated'
import { ok } from '@/lib/query/api'

export function useAccuracyRows() {
  const q = useAccuracy(once)
  const out = ok(q.data)
  const rows = out?.rows ?? []
  const habit = (key: HabitKey, side?: Side | null): AccuracyResult | undefined =>
    out?.habits.find((h) => h.habit === key && (h.side ?? null) === (side ?? null))?.result
  return {
    pending: q.isPending,
    habit,
    habitRow: (key: HabitKey, side?: Side | null) => {
      const result = habit(key, side)
      const kind = `habit.${key}${side ? `.${side}` : ''}` as const
      return result && { kind, result }
    },
    row: (kind: AccuracyKind): AccuracyRow | undefined => rows.find((r) => r.kind === kind),
  }
}
