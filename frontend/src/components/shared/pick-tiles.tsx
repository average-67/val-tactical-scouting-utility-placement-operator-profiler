import type { ReactNode } from 'react'
import type { Share as ShareValue } from '@/api/generated'
import { Tip } from '@/components/shared/hint'
import { isSmall, percentOf } from '@/lib/stats/shapes'
import { cn } from '@/lib/utils'

type PickTile = {
  key: string
  name: string
  image: ReactNode
  note?: ReactNode
  tip?: string
  share?: ShareValue
}

type PickTilesProps = {
  label: string
  tiles: PickTile[]
  value?: string
  onPick: (key: string) => void
  onHover?: (key?: string) => void
  beside?: boolean
}

export function PickTiles({ label, tiles, value, onPick, onHover, beside }: PickTilesProps) {
  return (
    <ul
      aria-label={label}
      className={cn(
        'grid gap-2 max-sm:flex max-sm:overflow-x-auto max-sm:px-0.5 max-sm:pb-2',
        // a few tiles keep their size, a full row fills the card
        tiles.length < 5 && !beside
          ? 'grid-cols-[repeat(auto-fill,minmax(8.75rem,1fr))]'
          : beside
            ? 'grid-cols-[repeat(auto-fit,minmax(12.5rem,1fr))]'
            : 'grid-cols-[repeat(auto-fit,minmax(8.75rem,1fr))]',
      )}
    >
      {tiles.map((t) => (
        <li key={t.key} className={cn('max-sm:shrink-0', beside ? 'max-sm:w-52' : 'max-sm:w-36')}>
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
                'relative flex h-full w-full press overflow-hidden rounded-md bg-raised text-left hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring',
                beside
                  ? 'items-center gap-3 p-2.5'
                  : 'flex-col justify-between gap-1.5 px-3 pt-2.5 pb-3',
              )}
            >
              <span className={cn('flex shrink-0 items-center', !beside && 'h-9')}>{t.image}</span>
              <span className="min-w-0">
                <span className="block truncate font-medium">{t.name}</span>
                {(t.note || t.share) && (
                  <span className="flex items-baseline justify-between gap-2 text-caption whitespace-nowrap text-muted-foreground">
                    {t.share ? (
                      <>
                        {!isSmall(t.share) && (
                          <span className="text-foreground">{percentOf(t.share)}%</span>
                        )}
                        <span>
                          {t.share.count}/{t.share.total}
                        </span>
                      </>
                    ) : (
                      <span className="truncate">{t.note}</span>
                    )}
                  </span>
                )}
              </span>
              {t.share && !isSmall(t.share) && (
                <span aria-hidden className="absolute inset-x-0 bottom-0 h-1 bg-track">
                  <span
                    className="bar-fill block h-full bg-bar"
                    style={{ width: `${percentOf(t.share)}%` }}
                  />
                </span>
              )}
            </button>
          </Tip>
        </li>
      ))}
    </ul>
  )
}
