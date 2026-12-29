import type { ReactNode } from 'react'
import type { Share as ShareValue } from '@/api/generated'
import { APP } from '@/lib/game/app'
import { GREY_UNDER, isSmall, live, NONE, percentOf } from '@/lib/stats/shapes'
import { againstLine, gamesLine, gapPoints, tip } from '@/lib/stats/tip'
import { cn } from '@/lib/utils'
import { type League, ShareBar } from './bars'

type FigureProps = { value: ReactNode; sample?: ReactNode; sm?: boolean; className?: string }

export const Figure = ({ value, sample, sm, className }: FigureProps) => (
  <span
    className={cn(
      'flex flex-wrap items-baseline gap-x-2 gap-y-1.5 font-label leading-none tabular-nums',
      className,
    )}
  >
    <span
      className={cn(
        'font-bold',
        sm ? 'text-xl leading-6' : 'text-kpi leading-none tracking-[-0.02em]',
      )}
    >
      {value}
    </span>
    {sample && <span className="text-label font-medium text-faint">{sample}</span>}
  </span>
)

type ShareFigureProps = { share: ShareValue; className?: string }

export const ShareFigure = ({ share, className }: ShareFigureProps) =>
  isSmall(share) ? (
    <span
      className={cn(
        'font-label text-[length:calc(22px*var(--fs,1))] leading-[calc(28px*var(--fs,1))] font-bold tabular-nums',
        className,
      )}
    >
      {share.count}/{share.total}
    </span>
  ) : (
    <Figure
      value={`${percentOf(share)}%`}
      sample={`${share.count}/${share.total}`}
      className={className}
    />
  )

type StatsProps = { children: ReactNode; label?: string }

export const Stats = ({ children, label }: StatsProps) => (
  <div className="@container">
    <dl
      aria-label={label}
      className="grid grid-cols-2 gap-3 @2xl:grid-flow-col @2xl:auto-cols-fr @2xl:grid-cols-none [&>:last-child:nth-child(odd)]:@max-2xl:col-span-2"
    >
      {children}
    </dl>
  </div>
)

const leagueOf = (league?: League) => {
  if (typeof league === 'number') return league
  return live(league) && !isSmall(league) ? percentOf(league) : undefined
}

type VersusProps = { share: ShareValue; league: number; name: string }

function Versus({ share, league, name }: VersusProps) {
  const gap = gapPoints(percentOf(share), league)
  return (
    <>
      <span className="font-medium text-foreground">{gap === 'same' ? 'Same as' : gap}</span>{' '}
      {gap !== 'same' && 'vs '}
      {name} {Math.round(league)}%
    </>
  )
}

type StatProps = {
  label: ReactNode
  share?: ShareValue
  value?: ReactNode
  sample?: ReactNode
  league?: League
  /** What the line on the bar is. */
  name?: string
  unit?: string
  title?: string
  hint?: string
  note?: ReactNode
  art?: ReactNode
  tip?: string
}

export function Stat({
  label,
  share,
  value,
  sample,
  league,
  name = 'league',
  unit = APP.unit,
  title = typeof label === 'string' ? label : '',
  hint,
  note,
  art,
  tip: text,
}: StatProps) {
  const other = leagueOf(league)
  const counted = share && live(share)
  const few = counted && isSmall(share)
  const under =
    counted && !few && other !== undefined ? (
      <Versus share={share} league={other} name={name} />
    ) : (
      (note ?? (few && `Fewer than ${GREY_UNDER} ${unit}`))
    )
  return (
    <div
      data-tip={
        text ??
        (share && tip(title, gamesLine(share, unit), againstLine(share, league, name, unit), hint))
      }
      className="row-live flex min-w-0 flex-col rounded-md bg-raised p-3"
    >
      <dt className="order-2 mt-1.5 mb-auto text-label text-muted-foreground">{label}</dt>
      <dd className="order-1 flex items-start justify-between gap-2">
        {!share && <Figure value={value} sample={sample} />}
        {counted && <ShareFigure share={share} />}
        {share && !counted && <span className="text-label text-faint">{NONE}</span>}
        {art}
      </dd>
      {share && (
        <dd className="order-3 mt-3">
          <ShareBar share={share} league={other} />
        </dd>
      )}
      {under && <dd className="order-4 mt-2 text-label text-muted-foreground">{under}</dd>}
    </div>
  )
}
