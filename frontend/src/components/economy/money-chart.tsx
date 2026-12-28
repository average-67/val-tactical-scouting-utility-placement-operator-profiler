import type { Money, MoneyLeague } from '@/api/generated'
import { cn } from '@/lib/utils'
import {
  MoneyKind,
  amountText,
  gapAt,
  gapText,
  halfOf,
  isThin,
  moneyCaption,
  roundTip,
  widestGap,
} from './money-data'

const LEAST_HEIGHT = 1_000

const LOOK = { team: 'bg-bar', league: 'border-2 border-chart-5 bg-card' } as const

type MoneyChartProps = { team: string; money: Money; league: MoneyLeague; kind: MoneyKind }

export function MoneyChart({ team, money, league, kind }: MoneyChartProps) {
  const rounds = money[kind].by_round.map((amount, i) => ({
    amount,
    gap: gapAt(money, league, kind, i),
    thin: isThin(money, league, i),
    text: roundTip(money, league, kind, i),
  }))
  const gaps = rounds.map((r) => r.gap ?? 0)
  const top = Math.max(0, ...gaps)
  const unit = 100 / Math.max(LEAST_HEIGHT, top - Math.min(0, ...gaps))
  const widest = widestGap(rounds)
  return (
    <>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-label">
        <Name look={LOOK.team} text={team} />
        <Name look={LOOK.league} text={league.name ?? 'League'} />
        <p className="xn max-sm:basis-full sm:ml-auto">{moneyCaption(money, league, kind)}</p>
      </div>
      <div className="mt-2 flex h-52 text-caption sm:h-60">
        {rounds.map((r, i) => (
          <Round key={i} {...r} round={i + 1} zero={top * unit} unit={unit} widest={i === widest} />
        ))}
      </div>
      <p className="mt-1 text-center text-caption text-faint">
        Round of {halfOf(money)}
        <span className="max-sm:hidden">
          {' '}
          and their {kind === MoneyKind.gear ? 'gear value' : 'credits left'} in it
        </span>
      </p>
      {rounds.some((r) => r.gap != null && r.thin) && (
        <p className="mt-2 text-caption text-faint">Faded: fewer than 8 maps.</p>
      )}
    </>
  )
}

type NameProps = { look: string; text: string }

const Name = ({ look, text }: NameProps) => (
  <span className="flex items-center gap-1.5">
    <span aria-hidden className={cn('size-2.5 shrink-0 rounded-full', look)} />
    {text}
  </span>
)

type RoundProps = {
  round: number
  text: string
  amount: number | null
  gap: number | null
  thin: boolean
  widest: boolean
  zero: number
  unit: number
}

function Round({ round, text, amount, gap, thin, widest, zero, unit }: RoundProps) {
  const less = gap != null && gap < 0
  return (
    <span
      role="img"
      tabIndex={0}
      aria-label={text.replaceAll('\n', '. ')}
      data-tip={text}
      className="flex min-w-0 flex-1 flex-col rounded-md text-center text-faint hover:bg-foreground/5 focus-visible:outline-2 focus-visible:outline-ring"
    >
      <span className="relative my-7 grow">
        <span className="glide absolute inset-x-0 h-px bg-chart-5" style={{ top: `${zero}%` }} />
        <span className={cn('absolute inset-0', thin && 'opacity-65')}>
          {gap != null && (
            <span
              className={cn(
                'glide absolute left-1/2 w-3 -translate-x-1/2 from-bar/5 to-bar/65 sm:w-4',
                less ? 'bg-linear-to-b' : 'bg-linear-to-t',
              )}
              style={{
                top: `${zero - Math.max(0, gap) * unit}%`,
                height: `${Math.abs(gap) * unit}%`,
              }}
            />
          )}
          <Dot at={zero} look={cn('size-2 sm:size-2.5', LOOK.league)} />
          {gap != null && <Dot at={zero - gap * unit} look={cn('size-3 sm:size-4', LOOK.team)} />}
          {gap != null && !thin && (
            <span
              className={cn(
                'glide absolute left-1/2 -translate-x-1/2 font-label font-bold text-foreground',
                less ? 'translate-y-2.5' : '-translate-y-[calc(100%+10px)]',
                !widest && 'max-sm:hidden',
              )}
              style={{ top: `${zero - gap * unit}%` }}
            >
              {gapText(gap)}
            </span>
          )}
        </span>
      </span>
      {round}
      <span className="h-lh text-muted-foreground max-sm:hidden">
        {amount != null && amountText(amount)}
      </span>
    </span>
  )
}

type DotProps = { at: number; look: string }

const Dot = ({ at, look }: DotProps) => (
  <span
    className={cn('glide absolute left-1/2 -translate-1/2 rounded-full', look)}
    style={{ top: `${at}%` }}
  />
)
