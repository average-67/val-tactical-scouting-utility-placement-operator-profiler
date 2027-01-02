import type { TipData } from '@/lib/stats/tip'
import { type ReactNode, useLayoutEffect, useRef } from 'react'
import type { Share as ShareValue } from '@/api/generated'
import { Tip } from '@/components/shared/tips/hint'
import { fraction, isSmall, percentText } from '@/lib/stats/shapes'
import { cn } from '@/lib/utils'
import { ShareBar } from '@/components/shared/charts/bars'

export type PickTile = {
  key: string
  name: string
  image: ReactNode
  mark?: ReactNode
  note?: ReactNode
  tip?: TipData
  share?: ShareValue
}

type PickTilesProps = {
  label: string
  tiles: PickTile[]
  value?: string
  onPick: (key: string) => void
  onHover?: (key?: string) => void
  beside?: boolean | 'tight' | 'wide'
}

const STRIP_OVER = 8

export function PickTiles({ label, tiles, value, onPick, onHover, beside }: PickTilesProps) {
  const row = useRef<HTMLUListElement>(null)
  useLayoutEffect(() => {
    const box = row.current?.getBoundingClientRect()
    const chosen = row.current?.querySelector('[aria-pressed=true]')?.getBoundingClientRect()
    if (!row.current || !box || !chosen) return
    row.current.scrollLeft +=
      Math.min(0, chosen.left - box.left) + Math.max(0, chosen.right - box.right)
  }, [value])
  const strip = tiles.length > STRIP_OVER
  const tight = beside === 'tight'
  const wide = beside === 'wide'
  return (
    <ul
      ref={row}
      aria-label={label}
      className={cn(
        'grid gap-2',
        wide && 'fill auto-rows-fr',
        strip && 'max-sm:flex max-sm:overflow-x-auto max-sm:px-0.5 max-sm:pb-2',
        tight
          ? 'grid-cols-2 sm:grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))]'
          : wide
            ? 'grid-cols-1'
            : beside
              ? 'grid-cols-[repeat(auto-fit,minmax(10.25rem,1fr))] sm:grid-cols-[repeat(auto-fit,minmax(12.5rem,1fr))]'
              : tiles.length < 5
                ? 'grid-cols-[repeat(auto-fill,minmax(8.75rem,1fr))]'
                : 'grid-cols-[repeat(auto-fit,minmax(8.75rem,1fr))]',
        !beside && tiles.length > 3 && '@max-xs:grid-cols-2',
      )}
    >
      {tiles.map((t) => (
        <li key={t.key} className={cn(strip && 'max-sm:w-36 max-sm:shrink-0')}>
          <Tip tip={t.tip}>
            <button
              type="button"
              aria-pressed={value === t.key}
              onClick={() => onPick(t.key)}
              onMouseEnter={() => onHover?.(t.key)}
              onMouseLeave={() => onHover?.(undefined)}
              onFocus={() => onHover?.(t.key)}
              onBlur={() => onHover?.(undefined)}
              className={cn(
                'relative flex h-full w-full press lift overflow-hidden rounded-md bg-raised text-left hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring',
                tight
                  ? 'items-center gap-2.5 pr-2'
                  : beside
                    ? 'items-center gap-2 p-2 sm:gap-3 sm:p-2.5'
                    : 'flex-col justify-between gap-1.5 px-3 pt-2.5 pb-3',
              )}
            >
              <span
                className={cn(
                  'pointer-events-none flex shrink-0 items-center',
                  tight
                    ? 'max-sm:*:size-14!'
                    : beside
                      ? !wide && 'max-sm:*:size-10! max-sm:**:data-face:size-10!'
                      : 'h-9',
                )}
              >
                {t.image}
              </span>
              {t.mark && !tight && <span className="absolute top-2 right-2">{t.mark}</span>}
              <span className="min-w-0">
                <span
                  className={cn('block leading-5 font-medium break-words', tight && 'text-label')}
                >
                  {t.name}
                </span>
                {(t.note || t.share) && (
                  <span className="flex flex-wrap items-baseline justify-between gap-x-2 text-caption whitespace-nowrap text-muted-foreground">
                    {t.share ? (
                      <>
                        <span className={cn(!isSmall(t.share) && 'text-foreground')}>
                          {percentText(t.share)}
                        </span>
                        <span className={cn(!!t.tip && 'count')}>{fraction(t.share)}</span>
                        {tight && t.mark}
                      </>
                    ) : (
                      <span className="grow whitespace-normal">{t.note}</span>
                    )}
                  </span>
                )}
              </span>
              {t.share && (
                <ShareBar
                  share={t.share}
                  sm
                  className="absolute inset-x-0 bottom-0 rounded-none bg-raised"
                />
              )}
            </button>
          </Tip>
        </li>
      ))}
    </ul>
  )
}
