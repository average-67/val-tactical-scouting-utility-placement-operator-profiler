import { tipOn } from '@/lib/app/tips'
import { Swords } from 'lucide-react'
import type { ReactNode } from 'react'
import { APP } from '@/lib/game/app'
import {
  fraction,
  isSmall,
  percentText,
  type Share as ShareValue,
  unitOf,
  xOfN,
} from '@/lib/stats/shapes'
import { cn } from '@/lib/utils'

type CountedProps = { percent: string; count: string }

const Counted = ({ percent, count }: CountedProps) => (
  <span data-count={count} className="relative whitespace-nowrap">
    {percent}
    <span className="count xn"> ({count})</span>
  </span>
)

export const withCounts = (text: ReactNode): ReactNode =>
  typeof text === 'string'
    ? text
        .split(/(<?\d+% \([\d,]+\/[\d,]+[^)]*\))/)
        .map((part, i) =>
          i % 2 ? (
            <Counted
              key={i}
              percent={part.slice(0, part.indexOf(' ('))}
              count={part.slice(part.indexOf('(') + 1, -1)}
            />
          ) : (
            part
          ),
        )
    : text

type ShareProps = {
  share: ShareValue
  unit: string
  percent?: boolean
  compact?: boolean
  className?: string
}

export function Share({ share, unit, percent, compact, className }: ShareProps) {
  if (share.total === 0)
    return (
      <span className={cn('text-label text-faint', className)}>
        {compact ? '0%' : 'none in this window'}
      </span>
    )
  const small = isSmall(share)
  const counted = `${fraction(share)} ${unitOf(share.total, unit)}`.trim()
  return (
    <span
      className={cn(!percent && 'whitespace-nowrap', small && 'text-muted-foreground', className)}
    >
      {percent ? (
        <Counted percent={percentText(share)} count={counted} />
      ) : compact ? (
        fraction(share)
      ) : (
        counted
      )}
    </span>
  )
}

type ShareIconProps = { share: ShareValue; unit?: string }

export function ShareIcon({ share, unit = APP.unit }: ShareIconProps) {
  const Icon = unit === 'series' ? Swords : APP.unitIcon
  return (
    <span {...tipOn(xOfN(share, unit))} className="whitespace-nowrap">
      {percentText(share)} <Icon aria-hidden className="inline size-3.5 align-[-2px]" />
      <span className="sr-only">({xOfN(share, unit)})</span>
    </span>
  )
}

/** The percent over its count, for a tile with little room. */
export const ShareStack = ({ share, className }: { share: ShareValue; className?: string }) => (
  <span className={cn('grid justify-items-center tabular-nums', className)}>
    <span className={cn('text-body font-medium', isSmall(share) && 'text-muted-foreground')}>
      {percentText(share)}
    </span>
    <span className="count text-caption text-muted-foreground">{fraction(share)}</span>
  </span>
)
