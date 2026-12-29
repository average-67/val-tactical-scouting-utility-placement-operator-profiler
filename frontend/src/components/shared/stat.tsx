import type { ReactNode } from 'react'
import type { Share as ShareValue } from '@/api/generated'
import { APP } from '@/lib/game/app'
import type { GlyphName } from '@/lib/game/glyphs'
import { TONE } from '@/lib/game/tones'
import {
  fraction,
  GREY_UNDER,
  isSmall,
  live,
  NONE,
  pct,
  percentOf,
  percentText,
  wholePercent,
} from '@/lib/stats/shapes'
import { againstLine, gamesLine, gapPoints, tip } from '@/lib/stats/tip'
import { cn } from '@/lib/utils'
import { type League, ShareBar } from './bars'
import { Glyph } from './glyph'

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
      {fraction(share)}
    </span>
  ) : (
    <Figure value={percentText(share)} sample={fraction(share)} className={className} />
  )

type StatsProps = { children: ReactNode; label?: string }

export const Stats = ({ children, label }: StatsProps) => (
  <div className="@container fill">
    <dl
      aria-label={label}
      className="-mb-3 grid h-[calc(100%+0.75rem)] auto-rows-[auto_auto_1fr_auto] grid-cols-2 gap-x-3 [&>*]:row-span-4 [&>*]:mb-3 [&>*]:grid-rows-subgrid @2xl:grid-flow-col @2xl:auto-cols-fr @2xl:grid-cols-none [&>:last-child:nth-child(odd)]:@max-2xl:col-span-2"
    >
      {children}
    </dl>
  </div>
)

const leagueOf = (league?: League) => {
  if (typeof league === 'number') return league
  return live(league) && !isSmall(league) ? pct(league) : undefined
}

type VersusProps = { share: ShareValue; league: number; name: string }

function Versus({ share, league, name }: VersusProps) {
  const gap = gapPoints(percentOf(share), league)
  return (
    <>
      <span className="font-medium text-foreground">{gap === 'same' ? 'Same as' : gap}</span>{' '}
      <span className="whitespace-nowrap">
        {gap !== 'same' && 'vs '}
        {name} {wholePercent(league)}
      </span>
    </>
  )
}

type UnderProps = {
  share?: ShareValue
  league?: number
  name: string
  unit: string
  note?: ReactNode
}

function underOf({ share, league, name, unit, note }: UnderProps) {
  if (!live(share)) return note
  if (!isSmall(share) && league !== undefined)
    return <Versus share={share} league={league} name={name} />
  if (!isSmall(share) || note != null) return note
  return (
    <span className="few-said">
      Fewer than {GREY_UNDER} {unit}
    </span>
  )
}

type StatProps = {
  /** its own subject: the sign in the corner and its colour */
  mark?: GlyphName
  label: ReactNode
  share?: ShareValue
  value?: ReactNode
  sample?: ReactNode
  league?: League
  name?: string
  unit?: string
  title?: string
  hint?: string
  note?: ReactNode
  art?: ReactNode
  tip?: string
}

export function Stat({
  mark,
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
  art = mark && <Glyph name={mark} className="size-6 shrink-0 text-tone" />,
  tip: text,
}: StatProps) {
  const other = leagueOf(league)
  const counted = share && live(share)
  const under = underOf({ share, league: other, name, unit, note })
  const about =
    text ??
    (share && tip(title, gamesLine(share, unit), againstLine(share, league, name, unit), hint))
  return (
    <div
      data-tone={mark && TONE[mark]}
      data-tip={about}
      tabIndex={about ? 0 : undefined}
      className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start rounded-md bg-raised p-3 focus-visible:outline-2 focus-visible:outline-ring"
    >
      <dt className="row-start-2 mt-1.5 text-label text-muted-foreground">{label}</dt>
      <dd className="row-start-1 flex items-start justify-between gap-2">
        {!share && <Figure value={value} sample={sample} />}
        {counted && <ShareFigure share={share} />}
        {share && !counted && <span className="text-label text-faint">{NONE}</span>}
        {art}
      </dd>
      {share && (
        <dd className="row-start-3 mt-3 self-end">
          <ShareBar share={share} league={other} />
        </dd>
      )}
      {under && <dd className="row-start-4 mt-2 text-label text-muted-foreground">{under}</dd>}
    </div>
  )
}
