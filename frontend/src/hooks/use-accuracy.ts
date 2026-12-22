import { useAccuracy } from '@/api/generated'
import type { AccuracyKind, AccuracyResult, AccuracyRow, HabitKey, Side } from '@/api/generated'
import { ok } from '@/lib/query/api'

export function useAccuracyRows() {
  const q = useAccuracy()
  const out = ok(q.data)
  const rows = out?.rows ?? []
  return {
    pending: q.isPending,
    habit: (key: HabitKey, side?: Side | null): AccuracyResult | undefined =>
      out?.habits.find((h) => h.habit === key && (h.side ?? null) === (side ?? null))?.result,
    row: (kind: AccuracyKind): AccuracyRow | undefined => rows.find((r) => r.kind === kind),
  }
}
