import { Link } from '@tanstack/react-router'
import type { AccuracyKind } from '@/api/generated'
import { Tip } from '@/components/shared/hint'
import { accuracyWords, STATUS_WORDS } from '@/lib/stats/accuracy-words'
import type { AccuracyRow, HoldsStatus } from '@/lib/stats/shapes'

export type TestedCall = {
  kind: AccuracyKind | `habit.${string}`
  result: HoldsStatus
  ours?: AccuracyRow['ours']
  guess?: AccuracyRow['guess']
}

type HoldsUpProps = {
  row?: TestedCall
  unit?: string
  label?: string
}

export function HoldsUp({ row, unit, label }: HoldsUpProps) {
  if (!row) return null
  const words = accuracyWords(row, unit)
  return (
    <Tip tip={row.result === 'holds_up' && words ? words : WHY[row.result]}>
      <Link
        to="/accuracy"
        hash={row.result === 'too_few_games' ? undefined : row.kind}
        className="rounded-sm text-label text-muted-foreground underline decoration-dotted underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring max-md:inline-flex max-md:min-h-11 max-md:items-center"
      >
        {label && `${label}: `}
        {STATUS_WORDS[row.result]}
      </Link>
    </Tip>
  )
}

const WHY = {
  holds_up: 'It came back in later games more often than a plain guess.',
  record_only: 'What happened so far. In tests it did not tell what comes next.',
  too_few_games: 'Not enough games to test if it comes back.',
} as const
