import type { Rate } from '@/api/generated'
import { Hint, Tip } from '@/components/shared/hint'
import { live, percentText, rangeText } from '@/lib/stats/rate'
import { cn } from '@/lib/utils'

type RateTextProps = {
  rate: Rate
  className?: string
  compact?: boolean
  tip?: boolean
}

export function RateText({ rate, className, compact, tip }: RateTextProps) {
  if (!live(rate)) {
    const text = rate.hidden ? `too few ${rate.unit} to publish` : 'none in this window'
    return (
      <Tip tip={compact ? text : undefined}>
        <span className={cn('text-label text-faint', className)}>{compact ? '—' : text}</span>
      </Tip>
    )
  }
  if (tip) {
    return (
      <Hint tip={`${rate.x}/${rate.n} ${rate.unit}`}>
        <span className="font-medium">{percentText(rate)}</span>
      </Hint>
    )
  }
  const note = rate.thin ? 'Few games: no verdict' : rangeText(rate)
  const share = (
    <span className={rate.thin ? 'text-faint' : 'font-medium'}>{percentText(rate)}</span>
  )
  return (
    <Tip tip={note}>
      <span className={cn('whitespace-nowrap', className)}>
        {share}{' '}
        <span className="xn">
          {rate.x}/{rate.n}
          {!compact && ` ${rate.unit}`}
        </span>
      </span>
    </Tip>
  )
}
