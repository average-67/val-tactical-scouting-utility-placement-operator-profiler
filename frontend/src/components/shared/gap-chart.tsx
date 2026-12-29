import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { LEAGUE_DOT, Legend, Mark } from './legend'

const TEAM_DOT = 'bg-bar'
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
  tip: string
}

export function widestGap(steps: Pick<GapStep, 'gap' | 'few'>[]) {
  const sizes = steps.map((s) => (s.few ? 0 : Math.abs(s.gap ?? 0)))
  const widest = Math.max(...sizes)
  return widest ? sizes.indexOf(widest) : -1
}

type GapChartProps = {
  names: [string, string]
  steps: GapStep[]
  least: number
  axis: ReactNode
  caption?: ReactNode
  few?: string
}

export function GapChart({ names, steps, least, axis, caption, few }: GapChartProps) {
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
      <Legend
        items={[
          { name: names[0], look: TEAM_DOT, mark: Mark.dot },
          { name: names[1], look: LEAGUE_DOT, mark: Mark.dot },
        ]}
        few={steps.some((s) => s.gap != null && s.few) && few}
      >
        {caption && <span className="max-sm:basis-full sm:ml-auto">{caption}</span>}
      </Legend>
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
}: StepProps) {
  const less = gap != null && gap < 0
  const end = zero - (gap ?? 0) * unit
  return (
    <span
      role="img"
      tabIndex={0}
      aria-label={tip.replaceAll('\n', '. ')}
      data-tip={tip}
      className="flex min-w-0 flex-1 flex-col rounded-sm text-center text-faint focus-visible:outline-2 focus-visible:outline-ring"
    >
      <span className="relative my-7 grow">
        <span className="glide absolute inset-x-0 h-px bg-chart-5" style={{ top: `${zero}%` }} />
        <span className={cn('absolute inset-0', few && 'opacity-few')}>
          {gap != null && (
            <span
              className={cn(
                'glide absolute left-1/2 w-3 -translate-x-1/2 from-bar/5 to-bar/65 sm:w-4',
                less ? 'bg-linear-to-b' : 'bg-linear-to-t',
              )}
              style={{ top: `${Math.min(zero, end)}%`, height: `${Math.abs(end - zero)}%` }}
            />
          )}
          <Dot at={zero} look={cn('size-2 sm:size-mark', LEAGUE_DOT)} />
          {gap != null && <Dot at={end} look={cn('size-3 sm:size-4', TEAM_DOT)} />}
        </span>
        {gap != null && (roomy || !few) && (
          <span
            className={cn(
              'glide absolute left-1/2 -translate-x-1/2 font-label font-bold',
              few ? 'text-muted-foreground' : 'text-foreground',
              less ? 'translate-y-2.5' : '-translate-y-[calc(100%+10px)]',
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

type DotProps = { at: number; look: string }

const Dot = ({ at, look }: DotProps) => (
  <span
    className={cn('glide absolute left-1/2 -translate-1/2 rounded-full', look)}
    style={{ top: `${at}%` }}
  />
)
