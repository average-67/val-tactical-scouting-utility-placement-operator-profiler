import { type KeyboardEvent, type ReactNode, useCallback, useState } from 'react'
import { Slider } from '@/components/ui/slider'
import { grown } from '@/lib/app/grow'
import { tipOn } from '@/lib/app/tips/tips'
import { clock } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { groupsOf, type ReplayEvent } from './replay'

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

const MARK_PX = 24

function Row({ t, length, events, onPick, label }: RowProps) {
  const [width, setWidth] = useState(0)
  const row = useCallback((box: HTMLDivElement) => {
    const size = new ResizeObserver(() => setWidth(box.clientWidth / grown()))
    size.observe(box)
    return () => size.disconnect()
  }, [])
  const groups = groupsOf(events, width ? (MARK_PX / width) * length : 0)
  const current = Math.max(
    0,
    groups.findLastIndex(([e]) => e!.t <= t),
  )
  return (
    <div ref={row} role="group" aria-label={label} onKeyDown={arrows} className="relative mx-3 h-6">
      {groups.map((group, i) => {
        const e = group[0]!
        const each = group.map((x) => `${clock(x.t)}: ${x.name}`)
        const said = (each.length > 1 ? [`${each.length} events`, ...each] : each).join('\n')
        return (
          <button
            key={e.key}
            type="button"
            tabIndex={i === current ? 0 : -1}
            aria-label={said}
            {...tipOn(said)}
            onClick={() => onPick(e)}
            className={cn(
              'absolute top-0 grid size-6 -translate-x-1/2 place-items-center rounded-xs hover:bg-raised focus-visible:outline-2 focus-visible:outline-ring',
              e.look,
              e.t > t && 'opacity-55',
            )}
            style={{ left: `${(e.t / length) * 100}%` }}
          >
            {e.mark}
            {group.length > 1 && (
              <span className="absolute -right-0.5 -bottom-1 rounded-full bg-background px-0.5 font-label text-caption leading-3 font-bold text-foreground">
                {group.length}
              </span>
            )}
          </button>
        )
      })}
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
