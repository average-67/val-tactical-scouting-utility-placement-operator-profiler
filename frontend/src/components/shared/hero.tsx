import { type TipData, tipText } from '@/lib/stats/tip'
import { countTip } from '@/lib/stats/tip-cards'
import { tipOn } from '@/lib/app/tips'
import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { TileTools } from '@/components/shared/bento'
import type { Call } from '@/components/shared/call-cards'
import { GoSign } from '@/components/shared/go'
import { Block } from '@/components/shared/layout'
import { buttonVariants } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import type { GlyphName } from '@/lib/game/glyphs'
import type { teamTarget } from '@/lib/nav/nav'
import { withLeague } from '@/components/shared/league'
import { withCounts } from '@/components/shared/share'
import { cn } from '@/lib/utils'

export type HeroStat = {
  label: string
  value: ReactNode
  word?: string
  sample?: ReactNode
  league?: string
  leagueCount?: string
  few?: boolean
  test?: ReactNode
  tip?: TipData
}

const ONLY_COUNT = /^[\d,/]+ (games?|maps?|rounds?|series)$/

const countOf = (value: ReactNode, sample: ReactNode) =>
  typeof sample === 'string' &&
  (ONLY_COUNT.test(sample) ||
    (typeof value === 'string' && value.endsWith('%') && /^\d/.test(sample)))
    ? sample
    : undefined

const isBeside = (league?: ReactNode) => typeof league === 'string' && league.startsWith('league ')

type Counted = Pick<HeroStat, 'value' | 'sample' | 'tip' | 'leagueCount'> & { league?: ReactNode }

const statTip = (title: string, { value, sample, tip, ...theirs }: Counted) => {
  const count = countOf(value, sample)
  if (!count || (tip && tipText(tip).includes(count))) return tip
  if (!tip) return typeof value === 'string' ? countTip(title, { value, count, ...theirs }) : count
  return typeof tip === 'string' ? { title: tip, count } : { ...tip, count }
}

export type HeroProps = {
  mark: GlyphName
  title: string
  lead?: string
  sub?: string
  /** the answer in one name */
  name: ReactNode
  note?: ReactNode
  test?: ReactNode
  aside?: ReactNode
  /** the picture behind it */
  ground?: string
  /** who stands on it: a cut-out figure, a little taller than the tile */
  figure?: string
  /** drawn on the right where no figure stands: a gun, a piece of the map */
  art?: ReactNode
  labels?: ReactNode[]
  /** up to three numbers under a line */
  stats?: HeroStat[]
  /** where to go from here, the main one first */
  actions?: { label: string; to: ReturnType<typeof teamTarget> }[]
  /** the whole answer in one sentence */
  children?: ReactNode
}

/** The answer of a page: one name, one sentence, its numbers, and who or what it is about. The first tile of every page. */
export const Hero = ({
  mark,
  title,
  lead,
  sub,
  name,
  note,
  test,
  aside,
  ground,
  figure,
  art,
  labels = [],
  stats = [],
  actions = [],
  children,
}: HeroProps) => (
  <Block
    mark={mark}
    title={title}
    lead={lead}
    sub={sub}
    aside={
      aside && <span className="sm:rounded-sm sm:bg-background/80 sm:px-2 sm:py-0.5">{aside}</span>
    }
    className="turns relative isolate overflow-x-clip not-print:[content-visibility:visible]"
    art={
      <>
        <div className="absolute inset-0 overflow-hidden rounded-lg">
          {ground && (
            <img
              src={ground}
              alt=""
              fetchPriority="high"
              className={cn(
                'absolute inset-y-0 right-0 h-full w-3/4 [mask-image:linear-gradient(to_right,transparent_20%,black_65%)] object-cover object-[50%_25%] max-sm:opacity-20',
                figure || art ? 'opacity-45' : 'opacity-85',
              )}
            />
          )}
          {art && (
            <div className="absolute inset-y-0 right-0 w-3/5 [mask-image:linear-gradient(to_right,transparent_25%,black_65%)] max-sm:opacity-20">
              {art}
            </div>
          )}
        </div>
        {figure && (
          <div className="pointer-events-none absolute inset-x-0 -top-12 bottom-0 sm:[mask-image:linear-gradient(to_right,transparent_50%,black_62%)]">
            <img
              key={figure}
              src={figure}
              alt=""
              fetchPriority="high"
              className="stand absolute -right-40 bottom-0 h-[calc((100%-3rem)*1.08)] max-h-[31rem] max-w-none max-sm:opacity-20 md:max-xl:right-6 @2xl:-right-14"
            />
          </div>
        )}
      </>
    }
  >
    <div className="relative flex h-full flex-col">
      <div className="flex max-w-[17rem] grow flex-col items-start @xl:max-w-[24rem]">
        <p className="font-heading text-answer font-bold tracking-heading text-balance break-words">
          {name}
        </p>
        {(note || test) && (
          <p className="mt-2 text-label text-muted-foreground">
            {withCounts(note)}
            {test && <span className="whitespace-nowrap">&nbsp;{test}</span>}
          </p>
        )}
        {children && (
          <div data-attn="verdict" className="mt-4 text-section leading-6 font-medium text-pretty">
            {children}
          </div>
        )}
        {stats.length > 0 && (
          <dl className="mt-auto grid w-full auto-cols-fr gap-x-5 gap-y-3 pt-6 max-sm:grid-cols-2 sm:grid-flow-col sm:grid-rows-[auto_auto]">
            {stats.map((s) => {
              const about = statTip(s.label, s)
              return (
                <div
                  key={s.label}
                  {...tipOn(about)}
                  tabIndex={about ? 0 : undefined}
                  className="row-span-2 grid grid-rows-subgrid gap-y-1 border-t border-foreground/25 pt-2.5 focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <dt className="text-label font-medium">{s.label}</dt>
                  <dd>
                    <span className="flex flex-wrap items-baseline gap-x-1.5">
                      <TileNumber few={s.few} test={s.test}>
                        {s.value}
                      </TileNumber>
                      {s.word && <span className="xn">{s.word}</span>}
                      {isBeside(s.league) && (
                        <span className="text-label text-muted-foreground">
                          {withLeague(s.league)}
                        </span>
                      )}
                    </span>
                    {s.sample && (
                      <span
                        className={cn('xn block leading-4', countOf(s.value, s.sample) && 'count')}
                      >
                        {s.sample}
                      </span>
                    )}
                    {s.league && !isBeside(s.league) && (
                      <span className="xn block leading-4">{withLeague(s.league)}</span>
                    )}
                  </dd>
                </div>
              )
            })}
          </dl>
        )}
        {actions.length > 0 && (
          <div className={cn('flex flex-wrap gap-2 pt-6', stats.length === 0 && 'mt-auto')}>
            {actions.map((a, i) => (
              <Link
                key={a.label}
                {...a.to}
                className={buttonVariants({ variant: i ? 'outline' : 'default', size: 'touch' })}
              >
                {a.label}
              </Link>
            ))}
          </div>
        )}
      </div>
      {labels.length > 0 && (
        <ul
          className={cn(
            'flex flex-wrap gap-2 pt-5 text-label font-medium sm:absolute sm:-right-(--g) sm:-bottom-(--g) sm:grid sm:w-[calc(0.6*(100%+2*var(--g)))] sm:gap-0 sm:pb-3',
            labels.length > 1
              ? 'sm:grid-cols-2 sm:justify-items-center sm:pr-[1%] sm:pl-[19%]'
              : 'sm:justify-items-end sm:pr-3',
          )}
        >
          {labels.map((label, i) => (
            <li key={i} className="w-fit rounded-sm bg-background/80 px-2 py-0.5">
              {label}
            </li>
          ))}
        </ul>
      )}
    </div>
  </Block>
)

type TileNumberProps = { few?: boolean; test?: ReactNode; children: ReactNode }

const TileNumber = ({ few, test, children }: TileNumberProps) => (
  <span
    className={cn(
      'flex min-h-7 items-end gap-2 font-label font-bold tabular-nums',
      few ? 'text-kpi-sm' : 'text-kpi',
    )}
  >
    <span>{children}</span>
    {test && <span className="flex h-7 items-center">{test}</span>}
  </span>
)

type PictureTileProps = {
  name: string
  call: Omit<Call, 'id' | 'page' | 'league'> &
    Partial<Pick<Call, 'page'>> & { league?: ReactNode; tip?: TipData; word?: string }
  on?: boolean
  children?: ReactNode
}

const NUMBERS = 'flex w-fit max-w-[8rem] flex-wrap items-baseline gap-x-1.5 @xs:max-w-[12rem]'
const COUNTED = 'relative rounded-xs focus-visible:outline-2 focus-visible:outline-ring'

function tileTip(call: PictureTileProps['call'], count?: string) {
  if (typeof call.tip === 'object') {
    const counted = statTip(call.title, call)
    return { counted, said: counted && tipText(counted) }
  }
  if (!count) return { counted: call.tip, said: call.tip }
  return { counted: countTip(call.title, { ...call, count }), said: count }
}

/** One more thing beside the answer: the number on the left, its picture on the right. */
export const PictureTile = ({ name, call, on, children }: PictureTileProps) => {
  const beside = isBeside(call.league)
  const count = countOf(call.value, call.sample)
  const { counted, said } = tileTip(call, count)
  const numbers = (
    <>
      <TileNumber few={call.few}>{call.value}</TileNumber>
      {call.word && <span className="xn">{call.word}</span>}
      {beside && (
        <span className="text-label text-muted-foreground">{withLeague(call.league)}</span>
      )}
      {said && <span className="sr-only">{said}</span>}
    </>
  )
  return (
    <Card
      asChild
      className={cn(
        'group/tile tile turns relative isolate min-h-40 overflow-hidden p-(--g)',
        on && 'border-brand',
      )}
    >
      <section aria-current={on || undefined}>
        <div
          aria-hidden
          className={cn(
            'absolute inset-y-0 right-0 -z-10 w-3/5 [mask-image:linear-gradient(to_right,transparent_5%,black_55%)] opacity-80',
            call.page && 'transition-opacity group-hover/tile:opacity-100',
          )}
        >
          {call.art}
        </div>
        {call.page && (
          <Link
            {...call.page}
            aria-label={call.title}
            className="absolute inset-0 rounded-lg focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
          />
        )}
        <p className="text-label text-muted-foreground">{withLeague(name)}</p>
        <h3 className="mt-0.5 max-w-[9rem] text-body leading-5 font-semibold text-pretty @xs:max-w-[12rem]">
          {call.title}
          {call.page && <GoSign />}
        </h3>
        {children ?? (
          <p className="mt-2">
            {!counted ? (
              <span className={NUMBERS}>{numbers}</span>
            ) : call.page ? (
              <Link {...call.page} {...tipOn(counted)} className={cn(NUMBERS, COUNTED)}>
                {numbers}
              </Link>
            ) : (
              <span tabIndex={0} {...tipOn(counted)} className={cn(NUMBERS, COUNTED)}>
                {numbers}
              </span>
            )}
            <span className="block max-w-[8rem] text-caption text-pretty text-muted-foreground @xs:max-w-[12rem]">
              {!count && withLeague(call.sample)}
              {call.league && !beside && <span className="block">{withLeague(call.league)}</span>}
            </span>
          </p>
        )}
        {call.test && (
          <span className="absolute right-3 bottom-3 grid rounded-sm bg-card">{call.test}</span>
        )}
        <TileTools title={call.title} />
      </section>
    </Card>
  )
}
