import type { ReactNode } from 'react'
import type { Share as ShareValue } from '@/api/generated'
import { isSmall, live, percentOf } from '@/lib/stats/shapes'
import { cn } from '@/lib/utils'
import { Tip } from './hint'
import { Share } from './share'

// the name of a bar's comparison line, over the line itself
export const LineName = ({ at, children }: { at: number; children: ReactNode }) => (
  <span
    className="absolute bottom-full pb-0.5 text-caption leading-none whitespace-nowrap text-muted-foreground"
    style={{ translate: `-${Math.min(100, at)}%` }}
  >
    {children}
  </span>
)

type BarItem = {
  key: string
  label: ReactNode
  icon?: ReactNode
  share?: ShareValue
  rate?: ShareValue
  ref?: ShareValue | number
  refLabel?: string
  hint?: string
  unit?: string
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
  const lineOf = (it: BarItem) =>
    typeof it.ref === 'number'
      ? it.ref
      : it.ref && live(it.ref)
        ? (100 * it.ref.count) / it.ref.total
        : undefined
  // the line is named once, on the first bar that has it
  const named = items.find((it) => lineOf(it) !== undefined)?.key
  return (
    <ul className={cn('space-y-1', named && 'pt-3')}>
      {items.map((it) => {
        const r = (it.share ?? it.rate) as ShareValue
        const has = live(r)
        const w = has ? (100 * r.count) / r.total : 0
        const tick = lineOf(it)
        const counted = it.unit ?? unit
        const tip = `${it.hint ?? ''}${has ? `${percentOf(r)}%, ${r.count} of ${r.total} ${counted}${isSmall(r) ? ', few games' : ''}` : 'not enough games to show'}${
          tick !== undefined ? `, ${refName} ${Math.round(tick)}%` : ''
        }`
        const row = cn(
          'grid w-full grid-cols-[minmax(0,10rem)_1fr_8.5rem] items-center gap-3 rounded-sm px-1.5 py-1 text-left max-sm:grid-cols-[1fr_7.75rem] max-sm:gap-x-2 max-sm:gap-y-0.5 max-sm:*:first:col-span-2',
          wide && 'grid-cols-[minmax(0,17rem)_1fr_8.5rem]',
          // on a phone the line's name sits between the label and the bar
          it.key === named && 'max-sm:gap-y-3.5',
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
                >
                  {it.key === named && <LineName at={tick}>{refName}</LineName>}
                </span>
              )}
            </span>
            <Share share={r} unit={counted} percent compact className="text-right" />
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

type PairBarsProps = {
  items: PairItem[]
  names: [string, string]
  unit?: string
  hl?: string
  onHover?: (k?: string) => void
}

export function PairBars({ items, names, unit = 'rounds', hl, onHover }: PairBarsProps) {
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
  const faded = items.some((it) => [it.a, it.b].some((s) => live(s) && isSmall(s)))
  return (
    <>
      <p className="mb-3 flex flex-wrap items-center gap-4 text-label text-muted-foreground">
        <span>
          <span aria-hidden className="mr-1 inline-block size-2.5 bg-chart-1" />
          {names[0]}
        </span>
        <span>
          <span aria-hidden className="mr-1 inline-block size-2.5 bg-chart-2" />
          {names[1]}
        </span>
        {faded && <span className="text-faint">faded: fewer than 8</span>}
      </p>
      <ul className="space-y-2">
        {items.map((it) => (
          <li
            key={it.key}
            onMouseEnter={() => onHover?.(it.key)}
            onMouseLeave={() => onHover?.(undefined)}
            className={cn(
              'grid grid-cols-[minmax(0,10rem)_1fr_8.5rem] items-center gap-3 rounded-sm px-1.5 max-sm:grid-cols-[1fr_7.75rem] max-sm:gap-x-2 max-sm:gap-y-0.5 max-sm:*:first:col-span-2',
              hl === it.key && 'bg-secondary',
            )}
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
    </>
  )
}
