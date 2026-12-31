import { type ReactNode, useState } from 'react'
import type { Share as ShareValue } from '@/api/generated'
import type { Go } from '@/lib/nav/go'
import { countText, fraction, isSmall, pct, percentText, solid, unitOf } from '@/lib/stats/shapes'
import { shareCard } from '@/lib/stats/tip-cards'
import { tipOn } from '@/lib/app/tips/tips'
import { withLeague } from '@/components/shared/pictures/league'
import { cn } from '@/lib/utils'
import { GoLink } from '@/components/shared/layout/go'

const TICKS = 44
const UNLIT = 'fill-foreground/12'

type TicksProps = { lookOf: (tick: number) => string; long?: number; className: string }

const Ticks = ({ lookOf, long, className }: TicksProps) => (
  <svg aria-hidden data-bar="" viewBox="-50 -50 100 100" className={cn('absolute', className)}>
    {Array.from({ length: TICKS }, (_, i) => (
      <rect
        key={i}
        x={-1.6}
        y={-49}
        width={3.2}
        height={i === long ? 14 : 9}
        transform={`rotate(${(360 * i) / TICKS})`}
        className={i === long ? 'fill-foreground' : lookOf(i)}
      />
    ))}
  </svg>
)

type RingNumbersProps = { share: ShareValue; league?: ShareValue | null; unit: string }

const RingNumbers = ({ share, league, unit }: RingNumbersProps) => (
  <>
    <span className={cn('font-label font-bold', isSmall(share) ? 'text-kpi-sm' : 'text-kpi')}>
      {percentText(share)}
    </span>
    <span className={cn('xn', share.total && 'count')}>
      {share.total ? fraction(share) : `no ${unit}`}
    </span>
    {solid(league) && (
      <span className="xn leading-4">{withLeague(`league ${percentText(league)}`)}</span>
    )}
  </>
)

type RingProps = {
  share: ShareValue
  label: string
  mark?: ReactNode
  unit: string
  league?: ShareValue | null
  look?: string
  go?: Go
  onPick?: () => void
  on?: boolean
  big?: boolean
}

export function Ring({
  share,
  label,
  mark,
  unit,
  league,
  look = 'fill-bar',
  go,
  onPick,
  on,
  big,
}: RingProps) {
  const lit = Math.round((TICKS * pct(share)) / 100)
  const other = solid(league) ? league : undefined
  const at = other && Math.round((TICKS * pct(other)) / 100) % TICKS
  const about = shareCard(label, share, { unit, league: other })
  const box = cn(
    'relative grid aspect-square w-full place-items-center focus-visible:outline-2 focus-visible:outline-ring',
    big ? 'max-w-52' : 'max-w-36',
  )
  const inner = (
    <>
      <Ticks
        lookOf={(i) => (i < lit ? cn(look, isSmall(share) && 'opacity-few') : UNLIT)}
        long={at}
        className={onPick ? 'inset-2' : 'inset-0'}
      />
      <span className="grid justify-items-center text-center">
        <span className="max-w-[5.5rem] text-label leading-4 text-muted-foreground">
          <GoLink go={go} whole className="block">
            {mark}
            {label}
          </GoLink>
        </span>
        <RingNumbers share={share} league={other} unit={unit} />
      </span>
    </>
  )
  return onPick ? (
    <button
      type="button"
      aria-pressed={!!on}
      {...tipOn(about)}
      onClick={onPick}
      className={cn(box, 'press rounded-md')}
    >
      {inner}
    </button>
  ) : (
    <div
      {...tipOn(about)}
      tabIndex={go ? undefined : 0}
      className={cn(box, 'rounded-full', go && 'row-live')}
    >
      {inner}
    </div>
  )
}

type RingPart = {
  key: string
  name: string
  share: ShareValue
  league?: ShareValue | null
  look: string
  hint?: string
}

const endsOf = (parts: ShareValue[]) => {
  let sum = 0
  return parts.map((s) => Math.round((TICKS * (sum += s.count)) / s.total))
}

type SplitRingProps = { label: string; unit: string; parts: RingPart[] }

export function SplitRing({ label, unit, parts }: SplitRingProps) {
  const [chosen, setChosen] = useState<string>()
  const whole = parts[0]!.share
  const ends = endsOf(parts.map((p) => p.share))
  const lookOf = (tick: number) => {
    const part = parts[ends.findIndex((end) => tick < end)]
    if (!part) return UNLIT
    const dim = chosen !== undefined && chosen !== part.key
    return cn(
      'fill-current transition-opacity',
      part.look,
      isSmall(whole) && 'opacity-few',
      dim && 'opacity-20',
    )
  }
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-4 text-center">
      <div className="relative grid size-36 shrink-0 place-items-center">
        <Ticks lookOf={lookOf} className="inset-0" />
        <span className="grid justify-items-center">
          <span className="text-label leading-4 text-muted-foreground">{label}</span>
          <span className="font-label text-kpi font-bold">{countText(whole.total)}</span>
          <span className="xn">{unitOf(whole.total, unit)}</span>
        </span>
      </div>
      <ul aria-label={label} className="grid min-w-64 flex-1 grid-cols-3 gap-x-2">
        {parts.map(({ key, name, share, league, look, hint }) => (
          <li
            key={key}
            {...tipOn(shareCard(name, share, { unit, league, hint }))}
            tabIndex={0}
            onPointerEnter={() => setChosen(key)}
            onPointerLeave={() => setChosen(undefined)}
            className="grid content-start justify-items-center rounded-md focus-visible:outline-2 focus-visible:outline-ring"
          >
            <span className="text-label font-medium">
              <span
                aria-hidden
                data-bar=""
                className={cn('mr-1.5 inline-block size-mark bg-current', look)}
              />
              {name}
            </span>
            <RingNumbers share={share} league={league} unit={unit} />
          </li>
        ))}
      </ul>
    </div>
  )
}
