import { Hint } from '@/components/shared/hint'
import { accuracyWords, STATUS_WORDS, statusOf } from '@/lib/stats/accuracy-words'
import type { AccuracyRow } from '@/lib/stats/shapes'

type HoldsUpProps = {
  row?: AccuracyRow
  unit?: string
}

// One word, "Tested" or not; how the test went is behind it.
export function HoldsUp({ row, unit }: HoldsUpProps) {
  const status = statusOf(row)
  const words = row ? accuracyWords(row, unit) : ''
  return (
    <Hint tip={status === 'holds_up' && words ? words : WHY[status]}>
      <span className="text-label text-muted-foreground underline decoration-dotted underline-offset-4">
        {STATUS_WORDS[status]}
      </span>
    </Hint>
  )
}

const WHY = {
  holds_up: 'It came back in later games more often than a plain guess.',
  record_only: 'What happened so far. In tests it did not tell what comes next.',
  too_few_games: 'Not enough games to test if it comes back.',
} as const
