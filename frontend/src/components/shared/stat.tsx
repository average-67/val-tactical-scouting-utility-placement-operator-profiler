import type { TipData } from '@/lib/stats/tip'
import { tipOn } from '@/lib/app/tips'
import type { ReactNode } from 'react'
import type { Share as ShareValue } from '@/api/generated'
import { APP } from '@/lib/game/app'
import type { GlyphName } from '@/lib/game/glyphs'
import { TONE, type Tone } from '@/lib/game/tones'
import {
  fraction,
  isSmall,
  leagueOf,
  live,
  NONE,
  percentText,
  wholePercent,
} from '@/lib/stats/shapes'
import { againstLine, gamesLine, tip } from '@/lib/stats/tip'
import { withLeague } from '@/components/shared/league'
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
    <span className={cn('font-bold', sm ? 'text-kpi-sm' : 'text-kpi tracking-[-0.02em]')}>
      {value}
    </span>
    {sample && <span className="text-label font-medium text-faint">{sample}</span>}
  </span>
)

type ShareFigureProps = { share: ShareValue; sample?: ReactNode; className?: string }

export const ShareFigure = ({ share, sample, className }: ShareFigureProps) => (
  <Figure
    sm={isSmall(share)}
    value={
      <>
        {percentText(share)}
        <span className="count ml-2 text-label font-medium text-faint">{fraction(share)}</span>
      </>
    }
    sample={sample}
    className={className}
  />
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

const TONE_FILL: Record<Tone, string> = {
  gold: 'bg-(--kind-flash)',
  orange: 'bg-(--kind-stall)',
  pink: 'bg-(--kind-ultimate)',
  violet: 'bg-(--kind-placeable)',
  blue: 'bg-(--kind-smoke)',
  cyan: 'bg-(--kind-wall)',
  green: 'bg-(--kind-recon)',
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
  tip?: TipData
  fill?: string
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
  fill = mark && TONE_FILL[TONE[mark]],
}: StatProps) {
  const other = leagueOf(league)
  const counted = share && live(share)
  const about =
    text ??
    (share && tip(title, gamesLine(share, unit), againstLine(share, league, name, unit), hint))
  return (
    <div
      data-tone={mark && TONE[mark]}
      {...tipOn(about)}
      tabIndex={about ? 0 : undefined}
      className="relative grid min-w-0 grid-cols-[minmax(0,1fr)] content-start rounded-md bg-raised p-3 focus-visible:outline-2 focus-visible:outline-ring"
    >
      <dt className="row-start-2 mt-1.5 text-label text-muted-foreground">{label}</dt>
      <dd className="row-start-1 flex items-start justify-between gap-2">
        {!share && <Figure value={value} sample={sample} />}
        {counted && (
          <ShareFigure
            share={share}
            sample={
              other !== undefined && (
                <span className="text-muted-foreground">
                  {withLeague(`${name} ${wholePercent(other)}`)}
                </span>
              )
            }
          />
        )}
        {share && !counted && <span className="text-label text-faint">{NONE}</span>}
        {art}
      </dd>
      {share && (
        <dd className="row-start-3 mt-3 self-end">
          <ShareBar share={share} league={other} fill={fill} />
        </dd>
      )}
      {note && <dd className="row-start-4 mt-2 text-label text-muted-foreground">{note}</dd>}
    </div>
  )
}
