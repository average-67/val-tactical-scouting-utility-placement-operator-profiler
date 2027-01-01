import { type TipData, tipText } from '@/lib/stats/tip'
import { tipOn } from '@/lib/app/tips/tips'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { Legend, Mark } from './legend'

const MORE_DOT = 'bg-positive'
const LESS_DOT = 'bg-negative'
const CHARS_ON_PHONES = 36

const fitsPhones = (texts: (string | undefined)[]) =>
  texts.length * Math.max(0, ...texts.map((t) => t?.length ?? 0)) <= CHARS_ON_PHONES

export type GapStep = {
  key: string
  label: ReactNode
  gap: number | null
  text: string
  amount?: string
  few?: boolean
  tip: TipData
}

export function widestGap(steps: Pick<GapStep, 'gap' | 'few'>[]) {
  const sizes = steps.map((s) => (s.few ? 0 : Math.abs(s.gap ?? 0)))
  const widest = Math.max(...sizes)
  return widest ? sizes.indexOf(widest) : -1
}

type GapChartProps = {
  beside?: string
  steps: GapStep[]
  least: number
  axis: ReactNode
  caption?: ReactNode
  plain?: boolean
  dense?: boolean
}

export function GapChart({
  beside = 'league',
  steps,
  least,
  axis,
  caption,
  plain,
  dense,
}: GapChartProps) {
  const gaps = steps.map((s) => s.gap ?? 0)
  const top = Math.max(0, ...gaps)
  const span = top - Math.min(0, ...gaps)
  const room = Math.max(least, span)
  const unit = 100 / room
  const widest = widestGap(steps)
  const roomy = fitsPhones(steps.map((s) => s.text))
  const amounts = steps.some((s) => s.amount !== undefined)
  const amountsFit = fitsPhones(steps.map((s) => s.amount))
  return (
    <>
      {!plain && (
        <Legend
          items={[
            { name: <>Above {beside}</>, look: MORE_DOT, mark: Mark.dot },
            { name: <>Below {beside}</>, look: LESS_DOT, mark: Mark.dot },
          ]}
        >
          {caption && <span className="max-sm:basis-full sm:ml-auto">{caption}</span>}
        </Legend>
      )}
      <div className="flex h-plot text-caption">
        {steps.map(({ key, ...step }, i) => (
          <Step
            key={key}
            {...step}
            zero={(top + (room - span) / 2) * unit}
            unit={unit}
            roomy={roomy}
            widest={i === widest}
            amounts={amounts}
            amountsFit={amountsFit}
            plain={plain}
            dense={dense}
          />
        ))}
      </div>
      <p className="mt-1 text-center text-caption text-faint">{axis}</p>
    </>
  )
}

type StepProps = Omit<GapStep, 'key'> & {
  zero: number
  unit: number
  roomy: boolean
  widest: boolean
  amounts: boolean
  amountsFit: boolean
  plain?: boolean
  dense?: boolean
}

function Step({
  label,
  gap,
  text,
  amount,
  few,
  tip,
  zero,
  unit,
  roomy,
  widest,
  amounts,
  amountsFit,
  plain,
  dense,
}: StepProps) {
  const less = gap != null && gap < 0
  const end = zero - (gap ?? 0) * unit
  return (
    <span
      role="img"
      tabIndex={0}
      aria-label={tipText(tip).replaceAll('\n', '. ')}
      {...tipOn(tip)}
      className="flex min-w-0 flex-1 flex-col rounded-sm text-center text-faint focus-visible:outline-2 focus-visible:outline-ring"
    >
      <span className="relative my-7 grow">
        <span className="glide absolute inset-x-0 h-px bg-chart-5" style={{ top: `${zero}%` }} />
        <GapMark
          gap={gap}
          zero={zero}
          end={end}
          less={less}
          few={few}
          plain={plain}
          dense={dense}
        />
        {gap != null && (roomy || !few) && (!dense || widest) && (
          <span
            className={cn(
              'glide absolute left-1/2 -translate-x-1/2 font-label font-bold',
              few ? 'text-muted-foreground' : 'text-foreground',
              less ? 'translate-y-2.5' : '-translate-y-[calc(100%+0.625rem)]',
              !roomy && !widest && 'max-sm:hidden',
            )}
            style={{ top: `${end}%` }}
          >
            {text}
          </span>
        )}
      </span>
      {label}
      {amounts && (
        <span className={cn('h-lh text-muted-foreground', !amountsFit && 'max-sm:hidden')}>
          {amount}
        </span>
      )}
    </span>
  )
}

type GapMarkProps = Pick<StepProps, 'gap' | 'zero' | 'few' | 'plain' | 'dense'> & {
  end: number
  less: boolean
}

const GapMark = ({ gap, zero, end, less, few, plain, dense }: GapMarkProps) => (
  <span className={cn('absolute inset-0', few && 'opacity-few')}>
    {gap != null && (
      <span
        className={cn(
          'glide absolute left-1/2 -translate-x-1/2',
          dense ? 'w-2.5' : 'w-3 sm:w-4',
          less
            ? 'bg-linear-to-b from-negative/5 to-negative/65'
            : plain
              ? 'bg-linear-to-t from-bar/5 to-bar/65'
              : 'bg-linear-to-t from-positive/5 to-positive/65',
        )}
        style={{ top: `${Math.min(zero, end)}%`, height: `${Math.abs(end - zero)}%` }}
      />
    )}
    {gap != null && (
      <Dot
        at={end}
        look={cn(
          dense ? 'size-2.5' : 'size-3 sm:size-4',
          less ? LESS_DOT : plain ? 'bg-bar' : MORE_DOT,
        )}
      />
    )}
  </span>
)

type DotProps = { at: number; look: string }

const Dot = ({ at, look }: DotProps) => (
  <span
    className={cn('glide absolute left-1/2 -translate-1/2 rounded-full', look)}
    style={{ top: `${at}%` }}
  />
)
