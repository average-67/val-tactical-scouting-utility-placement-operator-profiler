import type { ReactNode } from 'react'
import type { Share as ShareValue } from '@/api/generated'
import { LineBar } from '@/components/shared/charts/bars'
import { GoLink } from '@/components/shared/layout/go'
import type { Go } from '@/lib/nav/go'
import { fraction, isSmall, pct, percentText, solid } from '@/lib/stats/shapes'
import { againstAverage, filledOf, placeOf, SQUARES } from '@/lib/stats/squares'
import { shareCard } from '@/lib/stats/tip-cards'
import { tipOn } from '@/lib/app/tips/tips'
import { cn } from '@/lib/utils'

type SquareRowProps = { share: ShareValue; look: string; className: string }

export const SquareRow = ({ share, look, className }: SquareRowProps) => (
  <span aria-hidden data-bar="" className={cn('grid grid-cols-5', className)}>
    {Array.from({ length: SQUARES }, (_, square) => (
      <span
        key={square}
        className="aspect-square overflow-hidden rounded-sm border border-foreground/20"
      >
        <span
          className={cn('bar-fill block h-full [mask:none]', look, isSmall(share) && 'opacity-few')}
          style={{ width: `${100 * filledOf(pct(share), square)}%` }}
        />
      </span>
    ))}
  </span>
)

type CountProps = { share: ShareValue; unit: string }

const Count = ({ share, unit }: CountProps) => (
  <span className={cn('xn', share.total && 'count')}>
    {share.total ? fraction(share) : `no ${unit}`}
  </span>
)

type SquaresProps = {
  share: ShareValue
  label: string
  mark?: ReactNode
  unit: string
  league?: ShareValue | null
  look?: string
  ink?: string
  go?: Go
  onPick?: () => void
  on?: boolean
}

const BOX =
  'relative grid w-full max-w-80 content-start gap-4 rounded-md border border-border p-4 text-left focus-visible:outline-2 focus-visible:outline-ring'

export function Squares({
  share,
  label,
  mark,
  unit,
  league,
  look = 'bg-bar',
  ink,
  go,
  onPick,
  on,
}: SquaresProps) {
  const few = isSmall(share)
  const average = solid(league) ? league : undefined
  const about = shareCard(label, share, { unit, league: average })
  const beside = average && !few && againstAverage(pct(share), pct(average))
  const inner = (
    <>
      <span className="flex items-center gap-2 font-medium">
        {mark}
        <GoLink go={go} whole>
          {label}
        </GoLink>
      </span>
      <span className="grid gap-0.5">
        <span className="flex flex-wrap items-baseline gap-x-2">
          <span
            className={cn(
              'font-label text-kpi font-bold tabular-nums',
              few ? 'text-muted-foreground' : ink,
            )}
          >
            {percentText(share)}
          </span>
          <Count share={share} unit={unit} />
        </span>
        {average && (
          <span className="text-label text-muted-foreground">
            league average {percentText(average)}
          </span>
        )}
      </span>
      <SquareRow share={share} look={look} className="max-w-48 gap-1" />
      {average && beside && (
        <span className="grid gap-2">
          <LineBar {...beside} fill={look} />
          <span className="text-label text-muted-foreground">
            {placeOf(pct(share), pct(average))}
          </span>
        </span>
      )}
    </>
  )
  return onPick ? (
    <button
      type="button"
      aria-pressed={!!on}
      {...tipOn(about)}
      onClick={onPick}
      className={cn(BOX, 'press', on && 'border-brand')}
    >
      {inner}
    </button>
  ) : (
    <div {...tipOn(about)} tabIndex={go ? undefined : 0} className={cn(BOX, go && 'row-live')}>
      {inner}
    </div>
  )
}

type SquareLinesProps = {
  label: string
  items: { key: string; label: string; share: ShareValue }[]
  unit: string
}

export const SquareLines = ({ label, items, unit }: SquareLinesProps) => (
  <ul aria-label={label} className="grid gap-3">
    {items.map(({ key, label: name, share }) => (
      <li
        key={key}
        {...tipOn(shareCard(name, share, { unit }))}
        tabIndex={0}
        className="grid grid-cols-[minmax(4.5rem,1fr)_minmax(0,11.5rem)_minmax(3.5rem,1fr)] items-center gap-3 rounded-sm focus-visible:outline-2 focus-visible:outline-ring"
      >
        <span className="font-medium">{name}</span>
        <SquareRow share={share} look="bg-bar" className="gap-1.5" />
        <span className="flex flex-wrap items-baseline justify-end gap-x-2 text-right">
          <Count share={share} unit={unit} />
          <span
            className={cn(
              'font-label text-section font-bold tabular-nums',
              isSmall(share) ? 'text-muted-foreground' : share.count > 0 && 'text-accent-text',
            )}
          >
            {percentText(share)}
          </span>
        </span>
      </li>
    ))}
  </ul>
)
