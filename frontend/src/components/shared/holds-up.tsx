import { Link } from '@tanstack/react-router'
import type { AccuracyKind } from '@/api/generated'
import { Tip } from '@/components/shared/hint'
import { testLine } from '@/lib/game/test-line'
import { STATUS_WORDS, WHY } from '@/lib/stats/accuracy-words'
import type { AccuracyRow, HoldsStatus } from '@/lib/stats/shapes'

export type TestedCall = {
  kind: AccuracyKind | `habit.${string}`
  result: HoldsStatus
  ours?: AccuracyRow['ours']
  guess?: AccuracyRow['guess']
  sample?: AccuracyRow['sample']
  sample_unit?: AccuracyRow['sample_unit']
}

type HoldsUpProps = {
  row?: TestedCall
  unit?: string
  label?: string
}

export function HoldsUp({ row, unit, label }: HoldsUpProps) {
  if (!row) return null
  const line = testLine(row, unit)
  return (
    <Tip tip={row.result === 'holds_up' && line ? line : WHY[row.result]}>
      <Link
        to="/accuracy"
        hash={row.result === 'too_few_games' ? undefined : row.kind}
        className="inline-flex min-h-6 items-center rounded-sm text-label text-muted-foreground underline decoration-dotted underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring max-md:min-h-11"
      >
        {label && `${label}: `}
        {STATUS_WORDS[row.result]}
      </Link>
    </Tip>
  )
}
