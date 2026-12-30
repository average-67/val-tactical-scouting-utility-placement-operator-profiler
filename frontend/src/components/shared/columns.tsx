import { type TipData, tipText } from '@/lib/stats/tip'
import { tipOn } from '@/lib/app/tips'
import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import type { Scale } from '@/lib/stats/scale'
import { cn } from '@/lib/utils'
import type { Go } from '@/lib/nav/go'

export type ColumnPart = { key: string; value: number; fill: string }

export type ColumnStep = {
  key: string
  parts: ColumnPart[]
  tip: TipData
  few?: boolean
  foot?: ReactNode
  link?: Go
}

type ColumnsProps = {
  steps: ColumnStep[]
  scale: Scale
  label: string
  sm?: boolean
  ends?: [string, string]
  hl?: string
  onHover?: (key?: string) => void
}

const LINK =
  'tap rounded-sm hover:bg-accent-tint focus-visible:outline-2 focus-visible:outline-ring'

export function Columns({ steps, scale, label, sm, ends, hl, onHover }: ColumnsProps) {
  const plot = sm ? 'h-plot-sm' : 'h-plot'
  const up = (n: number) => `${(100 * n) / scale.top}%`
  return (
    <div className="relative pt-2.5 pl-8">
      <div aria-hidden className={cn('absolute right-0 left-8', plot)}>
        {scale.ticks.map((v) => (
          <span key={v} className="absolute inset-x-0 border-t" style={{ bottom: up(v) }}>
            <span className="absolute right-full -translate-y-1/2 pr-2 text-label text-faint">
              {v}
            </span>
          </span>
        ))}
      </div>
      <ul aria-label={label} className={cn('flex', sm && 'gap-px')}>
        {steps.map(({ key, parts, tip, few, foot, link }) => {
          const total = parts.reduce((sum, p) => sum + p.value, 0)
          const inner = (
            <>
              <span
                aria-hidden
                className={cn('relative flex w-full items-end justify-center', plot)}
              >
                {!sm && (
                  <span className="absolute inset-y-0 border-l border-dotted border-line-strong" />
                )}
                <span
                  className={cn(
                    'relative flex w-full glide flex-col gap-0.5',
                    !sm && 'max-w-4 bg-card',
                    few && 'opacity-few',
                    hl !== undefined && hl !== key && 'opacity-40',
                  )}
                  style={{ height: up(total) }}
                >
                  {parts.map(
                    (p) =>
                      p.value > 0 && (
                        <span
                          key={p.key}
                          className={cn('min-h-0.5 basis-0 glide rounded-[2px]', p.fill)}
                          style={{ flexGrow: p.value / total }}
                        />
                      ),
                  )}
                </span>
              </span>
              {foot ?? <span className="sr-only">{tipText(tip)}</span>}
            </>
          )
          const look = 'flex w-full min-w-0 flex-col items-center gap-2'
          return (
            <li
              key={key}
              {...tipOn(link ? undefined : tip)}
              tabIndex={link || sm ? undefined : 0}
              onPointerEnter={() => onHover?.(key)}
              onPointerLeave={() => onHover?.()}
              className="relative min-w-0 flex-1 rounded-sm focus-visible:outline-2 focus-visible:outline-ring"
            >
              {link ? (
                <Link {...link} {...tipOn(tip)} className={cn(LINK, look, 'pb-1.5')}>
                  {inner}
                </Link>
              ) : (
                <span className={look}>{inner}</span>
              )}
            </li>
          )
        })}
      </ul>
      {ends && (
        <p aria-hidden className="mt-1 flex justify-between text-caption text-faint">
          <span>{ends[0]}</span>
          <span>{ends[1]}</span>
        </p>
      )}
    </div>
  )
}
