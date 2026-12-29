import { fraction, isSmall, percentText, type Share as ShareValue } from '@/lib/stats/shapes'
import { cn } from '@/lib/utils'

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
        {compact ? '—' : 'none in this window'}
      </span>
    )
  const small = isSmall(share)
  return (
    <span
      className={cn(!percent && 'whitespace-nowrap', small && 'text-muted-foreground', className)}
    >
      {percent && !small ? (
        <>
          {percentText(share)}{' '}
          <span className="xn whitespace-nowrap">
            ({fraction(share)}
            {!compact && ` ${unit}`})
          </span>
        </>
      ) : (
        <>
          {fraction(share)}
          {!compact && ` ${unit}`}
        </>
      )}
    </span>
  )
}

/** The percent over its count, for a tile with little room; under 8 only the count. */
export const ShareStack = ({ share, className }: { share: ShareValue; className?: string }) => (
  <span className={cn('grid justify-items-center tabular-nums', className)}>
    {!isSmall(share) && <span className="text-body font-medium">{percentText(share)}</span>}
    <span className="text-caption text-muted-foreground">{fraction(share)}</span>
  </span>
)
