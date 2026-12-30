import type { TipData } from '@/lib/stats/tip'
import { tipOn } from '@/lib/app/tips'
import type { ReactNode } from 'react'
import { clockScale } from '@/lib/stats/scale'
import { cn } from '@/lib/utils'
import type { Go } from '@/lib/nav/go'
import { Legend, type LegendItem, Mark } from './legend'
import { Row, Rows } from './row'

export type TimeDot = { key: string; seconds: number | null; tip?: TipData }

export type TimeRow = {
  key: string
  label: ReactNode
  icon?: ReactNode
  note?: ReactNode
  value: ReactNode
  dots: TimeDot[]
  few?: boolean
  group?: string
  tip: TipData
  link?: Go
}

type TimeDotsProps = {
  rows: TimeRow[]
  marks: (Pick<LegendItem, 'name' | 'look'> & { key: string })[]
  format: (seconds: number) => string
  label: string
  few?: string
  /** a thick line from the league to the other dot, in its colour when it comes first */
  joined?: boolean
  titled?: boolean
}

type JoinProps = {
  dots: TimeDot[]
  look?: string
  at: (seconds: number) => string
  faded?: boolean
}

function Join({ dots, look, at, faded }: JoinProps) {
  const league = dots.find((d) => d.key === 'league')?.seconds
  const own = dots.find((d) => d.key !== 'league')?.seconds
  if (league == null || own == null) return null
  return (
    <span
      className={cn(
        'absolute top-1/2 h-1 -translate-y-1/2',
        own < league ? look : 'bg-muted-foreground',
        faded && 'opacity-few',
      )}
      style={{
        left: at(Math.min(own, league)),
        right: `calc(100% - ${at(Math.max(own, league))})`,
      }}
    />
  )
}

export function TimeDots({ rows, marks, format, label, few, joined, titled }: TimeDotsProps) {
  const times = rows.flatMap((r) => r.dots.flatMap((d) => d.seconds ?? []))
  const { from, to, ticks } = clockScale(times)
  const at = (seconds: number) => `${(100 * (seconds - from)) / (to - from)}%`
  const lookOf = (key: string) => marks.find((m) => m.key === key)?.look
  const named = marks.length > 1 ? marks : []
  const faded = rows.some((r) => r.few && r.dots.some((d) => d.seconds != null)) && few
  const rowOf = (r: TimeRow, i: number) => (
    <Row
      key={r.key}
      split={!titled && i > 0 && r.group !== rows[i - 1].group}
      label={<span className="-my-0.5 line-clamp-3 py-0.5">{r.label}</span>}
      link={r.link}
      icon={r.icon}
      note={r.note}
      value={r.value}
      tip={r.tip}
    >
      <span aria-hidden className="relative mx-3 block h-5">
        {joined ? (
          <>
            <span className="absolute inset-x-0 top-1/2 h-px bg-border" />
            <Join
              dots={r.dots}
              look={marks.find((m) => m.key !== 'league')?.look}
              at={at}
              faded={r.few}
            />
          </>
        ) : (
          ticks.map((t) => (
            <span key={t} className="absolute -inset-y-1 w-px bg-border" style={{ left: at(t) }} />
          ))
        )}
        {r.dots.map(
          (d) =>
            d.seconds != null && (
              <span
                key={d.key}
                {...tipOn(d.tip)}
                className={cn(
                  'absolute top-1/2 -translate-1/2 rounded-full',
                  joined ? 'size-3' : 'size-mark',
                  lookOf(d.key),
                  r.few && d.key !== 'league' && 'opacity-few',
                )}
                style={{ left: at(d.seconds) }}
              />
            ),
        )}
      </span>
    </Row>
  )
  return (
    <>
      {(named.length > 0 || faded) && (
        <Legend
          items={named.map(({ name, look }) => ({ name, look, mark: Mark.dot }))}
          few={faded}
        />
      )}
      <Rows label={label}>
        {titled
          ? [...new Set(rows.map((r) => r.group))].map((group) => (
              <li key={group} className="mx-1.5 flex flex-col rounded-md bg-raised px-1.5 py-3">
                <h3 className="px-1.5 font-label text-body font-bold">{group}</h3>
                <ul aria-label={group} className="grid grow content-evenly">
                  {rows.filter((r) => r.group === group).map(rowOf)}
                </ul>
              </li>
            ))
          : rows.map(rowOf)}
        {ticks.length > 0 && (
          <li
            aria-hidden
            className={cn(
              titled ? 'px-4.5' : 'px-1.5',
              'text-caption text-faint @md:grid @md:grid-cols-[minmax(0,var(--label,10rem))_minmax(0,1fr)_8.5rem] @md:gap-x-3',
            )}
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
