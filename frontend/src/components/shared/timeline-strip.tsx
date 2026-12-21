import type { ReactNode } from 'react'
import type { Share } from '@/api/generated'
import { Share as ShareText } from '@/components/shared/share'
import { isSmall } from '@/lib/stats/shapes'
import { cn } from '@/lib/utils'

export type TimelineMark = { label: string; seconds: number; sample: Share; icon?: ReactNode }

export type TimelineStripProps = {
  marks: TimelineMark[]
  unit?: string
  axis?: 'game' | 'round'
  end?: number
  title?: string
  onPick?: (label: string) => void
}

const CHART = ['bg-chart-1', 'bg-chart-2', 'bg-chart-3', 'bg-chart-4', 'bg-chart-5']

const AXIS = {
  game: { end: 900, ticks: [0, 300, 600, 900], tick: (s: number) => `${s / 60} min` },
  round: { end: 100, ticks: [0, 25, 50, 75, 100], tick: (s: number) => `${s} s` },
}

const at = (s: number, ax: (typeof AXIS)['game']) =>
  s >= 60 && ax === AXIS.game
    ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`
    : `${Math.round(s)} s`

// Marks on a time axis (game minutes or round seconds); under 8 samples a mark is dimmed.
export function TimelineStrip({
  marks,
  unit = 'games',
  axis = 'game',
  end,
  title,
  onPick,
}: TimelineStripProps) {
  const ax = AXIS[axis]
  const last = end ?? ax.end
  const ticks = end ? ax.ticks.map((t) => (t / ax.end) * end) : ax.ticks
  const pos = (s: number) => `${(Math.min(Math.max(s, 0), last) / last) * 100}%`
  const sorted = [...marks].sort((a, b) => a.seconds - b.seconds)
  return (
    <figure>
      {title && <figcaption className="mb-1 text-label text-muted-foreground">{title}</figcaption>}
      <div className="relative mx-4 mt-6 mb-6 h-1.5 rounded-full bg-track">
        {sorted.map((m, i) => {
          const text = `${m.label}, ${at(m.seconds, ax)}, ${m.sample.count} of ${m.sample.total} ${unit}`
          const dot = (
            <>
              {m.icon && (
                <span className="absolute -top-6 left-1/2 -translate-x-1/2">{m.icon}</span>
              )}
              <span className={cn('block size-3 rounded-full', CHART[i % 5])} />
            </>
          )
          const cls = cn(
            'absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full focus-visible:outline-2 focus-visible:outline-ring',
            isSmall(m.sample) && 'opacity-40',
          )
          return onPick ? (
            <button
              key={m.label}
              type="button"
              aria-label={text}
              style={{ left: pos(m.seconds) }}
              className={cn(cls, 'cursor-pointer')}
              onClick={() => onPick(m.label)}
            >
              {dot}
            </button>
          ) : (
            <span
              key={m.label}
              role="img"
              tabIndex={0}
              aria-label={text}
              style={{ left: pos(m.seconds) }}
              className={cls}
            >
              {dot}
            </span>
          )
        })}
        {ticks.map((t) => (
          <span
            key={t}
            aria-hidden
            className="absolute top-3 -translate-x-1/2 text-caption whitespace-nowrap text-faint"
            style={{ left: pos(t) }}
          >
            {ax.tick(Math.round(t))}
          </span>
        ))}
      </div>
      <ul className="space-y-0.5 text-label">
        {sorted.map((m) => (
          <li key={m.label} className={cn(isSmall(m.sample) && 'text-muted-foreground')}>
            {m.label}, {at(m.seconds, ax)}: <ShareText share={m.sample} unit={unit} />
          </li>
        ))}
      </ul>
    </figure>
  )
}
