import type { ReactNode } from 'react'
import { clockScale } from '@/lib/stats/scale'
import { cn } from '@/lib/utils'
import type { Go } from '@/lib/nav/go'
import { Legend, type LegendItem, Mark } from './legend'
import { Row, Rows } from './row'

export type TimeDot = { key: string; seconds: number | null; tip?: string }

export type TimeRow = {
  key: string
  label: ReactNode
  icon?: ReactNode
  note?: ReactNode
  value: ReactNode
  dots: TimeDot[]
  few?: boolean
  tip: string
  link?: Go
}

type TimeDotsProps = {
  rows: TimeRow[]
  marks: (Pick<LegendItem, 'name' | 'look'> & { key: string })[]
  format: (seconds: number) => string
  label: string
  few?: string
}

export function TimeDots({ rows, marks, format, label, few }: TimeDotsProps) {
  const times = rows.flatMap((r) => r.dots.flatMap((d) => d.seconds ?? []))
  const { from, to, ticks } = clockScale(times)
  const at = (seconds: number) => `${(100 * (seconds - from)) / (to - from)}%`
  const lookOf = (key: string) => marks.find((m) => m.key === key)?.look
  const named = marks.length > 1 ? marks : []
  const faded = rows.some((r) => r.few && r.dots.some((d) => d.seconds != null)) && few
  return (
    <>
      {(named.length > 0 || faded) && (
        <Legend
          items={named.map(({ name, look }) => ({ name, look, mark: Mark.dot }))}
          few={faded}
        />
      )}
      <Rows label={label}>
        {rows.map((r) => (
          <Row
            key={r.key}
            label={<span className="-my-0.5 line-clamp-3 py-0.5">{r.label}</span>}
            link={r.link}
            icon={r.icon}
            note={r.note}
            value={r.value}
            tip={r.tip}
          >
            <span aria-hidden className="relative mx-3 block h-5">
              {ticks.map((t) => (
                <span
                  key={t}
                  className="absolute -inset-y-1 w-px bg-border"
                  style={{ left: at(t) }}
                />
              ))}
              {r.dots.map(
                (d) =>
                  d.seconds != null && (
                    <span
                      key={d.key}
                      data-tip={d.tip}
                      className={cn(
                        'absolute top-1/2 size-mark -translate-1/2 rounded-full',
                        lookOf(d.key),
                        r.few && d.key !== 'league' && 'opacity-few',
                      )}
                      style={{ left: at(d.seconds) }}
                    />
                  ),
              )}
            </span>
          </Row>
        ))}
        {ticks.length > 0 && (
          <li
            aria-hidden
            className="px-1.5 text-caption text-faint @md:grid @md:grid-cols-[minmax(0,var(--label,10rem))_minmax(0,1fr)_8.5rem] @md:gap-x-3"
          >
            <span className="relative mx-3 block h-lh @md:col-start-2">
              {ticks.map((t) => (
                <span
                  key={t}
                  className="absolute -translate-x-1/2 @md:@max-2xl:even:hidden"
                  style={{ left: at(t) }}
                >
                  {format(t)}
                </span>
              ))}
            </span>
          </li>
        )}
      </Rows>
    </>
  )
}
