import { accuracyWords, STATUS_WORDS, statusOf } from '@/lib/stats/accuracy-words'
import type { AccuracyRow } from '@/lib/stats/shapes'
import { cn } from '@/lib/utils'

type HoldsUpProps = {
  row?: AccuracyRow
  unit?: string
  className?: string
}

// Words only; the status is in the text, never in colour alone.
export function HoldsUp({ row, unit, className }: HoldsUpProps) {
  const status = statusOf(row)
  const words = row ? accuracyWords(row, unit) : ''
  const text =
    status === 'holds_up' && words
      ? `${STATUS_WORDS[status]}: ${words}`
      : STATUS_WORDS[status] +
        (status === 'too_few_games' && row?.ours ? ` (${row.ours.total})` : '')
  return (
    <span
      className={cn(
        'text-label',
        status === 'holds_up' ? 'font-medium' : 'text-muted-foreground',
        className,
      )}
    >
      {text}
    </span>
  )
}
