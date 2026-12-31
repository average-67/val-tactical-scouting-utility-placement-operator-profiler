import type { KeyboardEvent, ReactNode } from 'react'
import { Slider } from '@/components/ui/slider'
import { tipOn } from '@/lib/app/tips/tips'
import { clock } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import type { ReplayEvent } from './replay'

type RailProps = {
  t: number
  length: number
  step: number
  events: ReplayEvent[]
  rows: readonly [string, string]
  onSeek: (t: number) => void
  onPick: (e: ReplayEvent) => void
}

const STEP: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1 }

function arrows(e: KeyboardEvent<HTMLDivElement>) {
  const marks = [...e.currentTarget.querySelectorAll('button')]
  const next = marks[marks.indexOf(e.target as HTMLButtonElement) + (STEP[e.key] ?? NaN)]
  if (!next) return
  e.preventDefault()
  next.focus()
}

type RowProps = Pick<RailProps, 't' | 'length' | 'events' | 'onPick'> & { label: string }

function Row({ t, length, events, onPick, label }: RowProps) {
  const current = Math.max(
    0,
    events.findLastIndex((e) => e.t <= t),
  )
  return (
    <div role="group" aria-label={label} onKeyDown={arrows} className="relative mx-1.5 h-5">
      {events.map((e, i) => (
        <button
          key={e.key}
          type="button"
          tabIndex={i === current ? 0 : -1}
          aria-label={`${clock(e.t)}: ${e.name}`}
          {...tipOn(`${clock(e.t)}: ${e.name}`)}
          onClick={() => onPick(e)}
          className={cn(
            'absolute top-0 grid h-5 w-4 -translate-x-1/2 place-items-center rounded-xs hover:z-10 hover:bg-raised focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-ring',
            e.look,
            e.t > t && 'opacity-55',
          )}
          style={{ left: `${(e.t / length) * 100}%` }}
        >
          {e.mark}
        </button>
      ))}
    </div>
  )
}

export function EventRail({ t, length, step, events, rows, onSeek, onPick }: RailProps): ReactNode {
  const row = (side: 0 | 1) => (
    <Row
      label={rows[side]}
      t={t}
      length={length}
      events={events.filter((e) => e.row === side)}
      onPick={onPick}
    />
  )
  return (
    <div>
      {row(0)}
      <Slider
        label={`Time, ${clock(t)}`}
        min={0}
        max={length}
        step={step}
        value={[t]}
        onValueChange={([to]) => onSeek(to!)}
      />
      {row(1)}
    </div>
  )
}
