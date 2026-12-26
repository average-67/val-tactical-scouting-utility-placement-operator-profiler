import { useAccuracy } from '@/api/generated'
import type { AccuracyKind, AccuracyResult, AccuracyRow, HabitKey, Side } from '@/api/generated'
import { ok } from '@/lib/query/api'

export function useAccuracyRows() {
  const q = useAccuracy()
  const out = ok(q.data)
  const rows = out?.rows ?? []
  const habit = (key: HabitKey, side?: Side | null): AccuracyResult | undefined =>
    out?.habits.find((h) => h.habit === key && (h.side ?? null) === (side ?? null))?.result
  return {
    pending: q.isPending,
    habit,
    habitRow: (key: HabitKey, side?: Side | null) => {
      const of = (s: Side | null) => out?.habits.find((h) => h.habit === key && h.side === s)
      const test = of(side ?? null) ?? of(null)
      const kind = `habit.${key}${test?.side ? `.${test.side}` : ''}` as const
      return test && { kind, result: test.result }
    },
    row: (kind: AccuracyKind): AccuracyRow | undefined => rows.find((r) => r.kind === kind),
  }
}
