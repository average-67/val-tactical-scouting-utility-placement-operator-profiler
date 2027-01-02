import type { ReactNode } from 'react'
import type { Share as ShareValue } from '@/api/generated'
import { GoLink } from '@/components/shared/layout/go'
import { withLeague } from '@/components/shared/pictures/league'
import type { Go } from '@/lib/nav/go'
import { fraction, isSmall, pct, percentText, solid } from '@/lib/stats/shapes'
import { filledOf, SQUARES } from '@/lib/stats/squares'
import { shareCard } from '@/lib/stats/tip-cards'
import { tipOn } from '@/lib/app/tips/tips'
import { cn } from '@/lib/utils'

type SquareRowProps = { share: ShareValue; look: string }

const SquareRow = ({ share, look }: SquareRowProps) => (
  <span aria-hidden data-bar="" className="flex gap-1">
    {Array.from({ length: SQUARES }, (_, square) => (
      <span
        key={square}
        className="aspect-square min-w-0 flex-1 overflow-hidden rounded-xs bg-track"
      >
        <span
          className={cn('bar-fill block h-full', look, isSmall(share) && 'opacity-few')}
          style={{ width: `${100 * filledOf(pct(share), square)}%` }}
        />
      </span>
    ))}
  </span>
)

type SquaresProps = {
  share: ShareValue
  label: string
  mark?: ReactNode
  unit: string
  league?: ShareValue | null
  look?: string
  go?: Go
  onPick?: () => void
  on?: boolean
}

const BOX =
  'relative grid w-full max-w-80 content-start gap-2 rounded-md bg-raised p-3 text-left focus-visible:outline-2 focus-visible:outline-ring'

export function Squares({
  share,
  label,
  mark,
  unit,
  league,
  look = 'bg-bar',
  go,
  onPick,
  on,
}: SquaresProps) {
  const other = solid(league) ? league : undefined
  const about = shareCard(label, share, { unit, league: other })
  const inner = (
    <>
      <span className="text-label text-muted-foreground">
        <GoLink go={go} whole>
          {mark}
          {label}
        </GoLink>
      </span>
      <span className="flex flex-wrap items-baseline gap-x-2">
        <span
          className={cn(
            'font-label font-bold tabular-nums',
            isSmall(share) ? 'text-kpi-sm text-muted-foreground' : 'text-kpi',
          )}
        >
          {percentText(share)}
        </span>
        <span className={cn('xn', share.total && 'count')}>
          {share.total ? fraction(share) : `no ${unit}`}
        </span>
        {other && <span className="xn">{withLeague(`league ${percentText(other)}`)}</span>}
      </span>
      <SquareRow share={share} look={look} />
    </>
  )
  return onPick ? (
    <button
      type="button"
      aria-pressed={!!on}
      {...tipOn(about)}
      onClick={onPick}
      className={cn(BOX, 'press')}
    >
      {inner}
    </button>
  ) : (
    <div {...tipOn(about)} tabIndex={go ? undefined : 0} className={cn(BOX, go && 'row-live')}>
      {inner}
    </div>
  )
}
