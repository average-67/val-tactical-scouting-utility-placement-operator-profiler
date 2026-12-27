import { GREY_UNDER, isSmall, percentOf, type Share as ShareValue } from '@/lib/stats/shapes'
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
    <span className={cn('whitespace-nowrap', small && 'text-muted-foreground', className)}>
      {percent && !small ? (
        <>
          {percentOf(share)}%{' '}
          <span className="xn">
            ({share.count} of {share.total}
            {!compact && ` ${unit}`})
          </span>
        </>
      ) : (
        <>
          {share.count} of {share.total}
          {!compact && ` ${unit}`}
        </>
      )}
    </span>
  )
}

/** The percent over its count, for a tile with little room; under 8 only the count. */
export const ShareStack = ({ share, className }: { share: ShareValue; className?: string }) => (
  <span className={cn('grid justify-items-center tabular-nums', className)}>
    {!isSmall(share) && <span className="text-body font-medium">{percentOf(share)}%</span>}
    <span className="text-caption text-muted-foreground">
      {share.count} of {share.total}
    </span>
  </span>
)

type MeasureProps = {
  value: number
  unit: string
  games: number
  gamesUnit?: string
  className?: string
}

export function Measure({ value, unit, games, gamesUnit = 'games', className }: MeasureProps) {
  const small = games < GREY_UNDER
  return (
    <span className={cn('whitespace-nowrap', small && 'text-muted-foreground', className)}>
      {value} {unit}
      <span className="xn">
        , {games} {gamesUnit}
      </span>
    </span>
  )
}

export function Count({ value, className }: { value: number; className?: string }) {
  return <span className={className}>{value}</span>
}
