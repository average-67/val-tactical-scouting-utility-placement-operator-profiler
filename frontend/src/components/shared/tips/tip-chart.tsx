import { ChartKind, type TipBar, type TipChart, type TipPart, type TipPoint } from '@/lib/stats/tip'
import { cn } from '@/lib/utils'
import { LeagueLine } from '@/components/shared/pictures/marks'

type TipChartViewProps = { chart: TipChart }

export function TipChartView({ chart }: TipChartViewProps) {
  if (chart.kind === ChartKind.bars) return <Bars bars={chart.bars} />
  if (chart.kind === ChartKind.line) return <Line {...chart} />
  return chart.kind === ChartKind.stack ? <Cut {...chart} /> : <Donut {...chart} />
}

const least = (part: number) => (part > 0 ? 2 : 0)

type BarsProps = { bars: TipBar[] }

const Bars = ({ bars }: BarsProps) => (
  <div className="grid gap-1.25">
    {bars.map((bar, i) => (
      <span key={i} className="relative block h-bar rounded-full bg-track">
        <span
          className={cn(
            'tip-grow absolute inset-y-0 left-0 rounded-full',
            bar.look ?? 'bg-bar',
            bar.few && 'opacity-few',
          )}
          style={{ width: `${bar.part}%`, minWidth: least(bar.part) }}
        />
        {bar.line !== undefined && <LeagueLine at={bar.line} />}
      </span>
    ))}
  </div>
)

type PartsProps = { parts: TipPart[]; total?: number }

const sumOf = (parts: TipPart[]) => parts.reduce((sum, p) => sum + p.size, 0)

const partClass = ({ look = 'bg-bar', few }: TipPart) => cn(look, few && 'opacity-few')

function Cut({ parts, total = sumOf(parts) }: PartsProps) {
  const rest = total - sumOf(parts)
  return (
    <div className="tip-grow flex h-bar gap-0.5 overflow-hidden rounded-full">
      {parts.map(
        (part, i) =>
          part.size > 0 && (
            <span
              key={i}
              className={cn('min-w-0.5 basis-0', partClass(part))}
              style={{ flexGrow: part.size }}
            />
          ),
      )}
      {rest > 0 && (
        <span className="min-w-0.5 basis-0 bg-foreground/12" style={{ flexGrow: rest }} />
      )}
    </div>
  )
}

const TICKS = 30

function ticksOf(parts: TipPart[], total: number) {
  const counts = parts.map((p) =>
    p.size > 0 ? Math.max(1, Math.round((TICKS * p.size) / total)) : 0,
  )
  const sum = sumOf(parts)
  const lit = sum >= total ? TICKS : Math.min(TICKS - 1, Math.round((TICKS * sum) / total))
  const largest = counts.indexOf(Math.max(...counts))
  if (sum > 0) counts[largest]! += lit - counts.reduce((a, n) => a + n, 0)
  return counts
}

function Donut({ parts, total = sumOf(parts) }: PartsProps) {
  const looks = ticksOf(parts, total).flatMap((n, i) => Array<string>(n).fill(partClass(parts[i]!)))
  return (
    <div className="tip-fade relative size-11 shrink-0">
      {Array.from({ length: TICKS }, (_, i) => (
        <span
          key={i}
          className={cn(
            'absolute top-0 left-5.25 h-1.5 w-0.5 origin-[0.0625rem_1.375rem]',
            looks[i] ?? 'bg-foreground/12',
          )}
          style={{ rotate: `${(360 * i) / TICKS}deg` }}
        />
      ))}
    </div>
  )
}

type LineProps = {
  points: TipPoint[]
  league?: (number | null)[]
  at: number
  top?: number
}

function Line({ points, league, at, top }: LineProps) {
  const known = [...points.map((p) => p.value), ...(league ?? [])].filter((v) => v !== null)
  const low = Math.min(0, ...known)
  const span = (top ?? Math.max(...known, 0)) - low || 1
  const x = (i: number) => (points.length > 1 ? (100 * i) / (points.length - 1) : 50)
  const y = (v: number) => 100 - (100 * (v - low)) / span
  const path = (values: (number | null)[]) =>
    values
      .map((v, i) => {
        if (v === null) return ''
        const open = (values[i - 1] ?? null) === null
        return `${open ? 'M' : 'L'}${x(i)} ${y(v)}${open ? 'h0' : ''}`
      })
      .join('')
  const value = points[at]?.value ?? null
  return (
    <div>
      <div className="relative h-14">
        <div className="absolute inset-1.25">
          <span
            className="absolute -inset-y-1.25 w-px -translate-x-1/2 bg-line-strong"
            style={{ left: `${x(at)}%` }}
          />
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="tip-wipe absolute inset-0 size-full overflow-visible fill-none [&_path]:[stroke-linecap:round] [&_path]:[stroke-linejoin:round] [&_path]:[vector-effect:non-scaling-stroke]"
          >
            {league && <path d={path(league)} className="stroke-chart-5 stroke-[0.09375rem]" />}
            <path d={path(points.map((p) => p.value))} className="stroke-bar stroke-[0.125rem]" />
          </svg>
          {value !== null && (
            <span
              className="tip-fade absolute size-2.25 -translate-1/2 rounded-full bg-bar ring-[0.125rem] ring-popover"
              style={{ left: `${x(at)}%`, top: `${y(value)}%` }}
            />
          )}
        </div>
      </div>
      {points.length > 1 && (
        <p className="flex justify-between gap-2 text-caption text-muted-foreground">
          {[0, points.length - 1].map((i) => (
            <span key={i}>
              {points[i]!.name}
              {i !== at && points[i]!.value !== null && (
                <b className="ml-1.5 font-semibold text-popover-foreground">{points[i]!.text}</b>
              )}
            </span>
          ))}
        </p>
      )}
    </div>
  )
}
