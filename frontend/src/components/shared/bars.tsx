import type { ReactNode } from 'react'
import type { Share as ShareValue } from '@/api/generated'
import { isSmall, live, percentOf } from '@/lib/stats/shapes'
import { cn } from '@/lib/utils'
import { Tip } from './hint'
import { Share } from './share'

type BarItem = {
  key: string
  label: ReactNode
  icon?: ReactNode
  share?: ShareValue
  rate?: ShareValue
  ref?: ShareValue | number
  refLabel?: string
  hint?: string
}

type BarListProps = {
  items: BarItem[]
  hl?: string
  onHover?: (k?: string) => void
  onPick?: (k: string) => void
  refName?: string
  unit?: string
  // long labels: a wider label column
  wide?: boolean
}

export function BarList({
  items,
  hl,
  onHover,
  onPick,
  refName = 'league',
  unit = 'rounds',
  wide,
}: BarListProps) {
  return (
    <ul className="space-y-1">
      {items.map((it) => {
        const r = (it.share ?? it.rate) as ShareValue
        const has = live(r)
        const w = has ? (100 * r.count) / r.total : 0
        const tick =
          typeof it.ref === 'number'
            ? it.ref
            : it.ref && live(it.ref)
              ? (100 * it.ref.count) / it.ref.total
              : undefined
        const tip = `${it.hint ?? ''}${has ? `${percentOf(r)}%, ${r.count} of ${r.total} ${unit}${isSmall(r) ? ', few games' : ''}` : 'not enough games to show'}${
          tick !== undefined ? `, ${refName} ${Math.round(tick)}%` : ''
        }`
        const row = cn(
          'grid w-full grid-cols-[minmax(0,10rem)_1fr_8.5rem] items-center gap-3 rounded-sm px-1.5 py-1 text-left max-sm:grid-cols-[minmax(0,7.5rem)_1fr_6.5rem] max-sm:gap-2',
          wide &&
            'grid-cols-[minmax(0,17rem)_1fr_8.5rem] max-sm:grid-cols-[minmax(0,10rem)_1fr_6.5rem]',
          hl === it.key && 'bg-accent-tint',
        )
        const inner = (
          <>
            <span className="flex min-w-0 items-center gap-2">
              {onPick && <span className="sr-only">Filter by </span>}
              {it.icon}
              <span className="truncate">{it.label}</span>
            </span>
            <span className="relative h-2 rounded-full bg-track">
              {has && (
                <span
                  className="bar-fill absolute inset-y-0 left-0 block rounded-full bg-bar"
                  style={{
                    width: `${w}%`,
                    ...(isSmall(r)
                      ? {
                          background:
                            'repeating-linear-gradient(45deg, var(--primary) 0 3px, transparent 3px 6px)',
                          opacity: 0.5,
                        }
                      : {}),
                  }}
                />
              )}
              {tick !== undefined && (
                <span
                  aria-hidden
                  className="absolute -inset-y-1 w-0.5 bg-foreground"
                  style={{ left: `${tick}%` }}
                />
              )}
            </span>
            <Share share={r} unit={unit} percent compact className="text-right" />
          </>
        )
        return (
          <Tip key={it.key} tip={tip}>
            <li
              onMouseEnter={() => onHover?.(it.key)}
              onMouseLeave={() => onHover?.(undefined)}
              className={onPick ? undefined : row}
            >
              {onPick ? (
                <button
                  type="button"
                  aria-pressed={hl === it.key}
                  onClick={() => onPick(it.key)}
                  className={cn(
                    row,
                    'cursor-pointer hover:bg-accent-tint focus-visible:outline-2 focus-visible:outline-ring',
                  )}
                >
                  {inner}
                </button>
              ) : (
                inner
              )}
            </li>
          </Tip>
        )
      })}
    </ul>
  )
}

type PairItem = { key: string; label: ReactNode; icon?: ReactNode; a: ShareValue; b: ShareValue }

type PairBarsProps = { items: PairItem[]; names: [string, string]; unit?: string }

export function PairBars({ items, names, unit = 'rounds' }: PairBarsProps) {
  const bar = (r: ShareValue, cls: string) => {
    const has = live(r)
    return (
      <span className="relative block h-2 rounded-full bg-track">
        {has && (
          <span
            className={cn('bar-fill absolute inset-y-0 left-0 block rounded-full', cls)}
            style={{
              width: `${(100 * r.count) / r.total}%`,
              ...(isSmall(r) ? { opacity: 0.5 } : {}),
            }}
          />
        )}
      </span>
    )
  }
  return (
    <>
      <ul className="space-y-2">
        {items.map((it) => (
          <li
            key={it.key}
            className="grid grid-cols-[minmax(0,10rem)_1fr_8.5rem] items-center gap-3 px-1.5 max-sm:grid-cols-[minmax(0,7.5rem)_1fr_6.5rem] max-sm:gap-2"
          >
            <span className="flex min-w-0 items-center gap-2">
              {it.icon}
              <span className="truncate">{it.label}</span>
            </span>
            <span className="space-y-1">
              {bar(it.a, 'bg-chart-1')}
              {bar(it.b, 'bg-chart-2')}
            </span>
            <span className="space-y-0.5 text-right">
              <Share share={it.a} unit={unit} percent compact className="block" />
              <Share share={it.b} unit={unit} percent compact className="block" />
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-3 flex flex-wrap items-center gap-3 text-caption text-faint">
        <span>
          <span aria-hidden className="mr-1 inline-block size-2 bg-chart-1" />
          {names[0]}
        </span>
        <span>
          <span aria-hidden className="mr-1 inline-block size-2 bg-chart-2" />
          {names[1]}
        </span>
        <span>dimmed: fewer than 8</span>
      </p>
    </>
  )
}
