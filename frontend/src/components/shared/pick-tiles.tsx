import type { ReactNode } from 'react'
import { Tip } from '@/components/shared/hint'

export type PickTile = {
  key: string
  name: string
  image: ReactNode
  note?: ReactNode
  tip?: string
  // 0 to 100: a bar along the tile's foot
  fill?: number
}

type PickTilesProps = {
  label: string
  tiles: PickTile[]
  value?: string
  onPick: (key: string) => void
  onHover?: (key?: string) => void
}

// The picture row above a map: one tile a gun or an ability, a click shows only its marks.
export function PickTiles({ label, tiles, value, onPick, onHover }: PickTilesProps) {
  return (
    <ul
      aria-label={label}
      className="grid grid-cols-[repeat(auto-fit,minmax(7.75rem,1fr))] gap-2 max-sm:flex max-sm:overflow-x-auto max-sm:px-0.5 max-sm:pb-2"
    >
      {tiles.map((t) => (
        <li key={t.key} className="max-sm:w-32 max-sm:shrink-0">
          <Tip tip={t.tip}>
            <button
              type="button"
              aria-pressed={value === t.key}
              onClick={() => onPick(t.key)}
              onMouseEnter={() => onHover?.(t.key)}
              onMouseLeave={() => onHover?.(undefined)}
              onFocus={() => onHover?.(t.key)}
              onBlur={() => onHover?.(undefined)}
              className="relative flex h-full w-full flex-col justify-between gap-1.5 press overflow-hidden rounded-md bg-raised px-3 pt-2.5 pb-3 text-left hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring"
            >
              <span className="flex h-9 items-center">{t.image}</span>
              <span className="min-w-0">
                <span className="block truncate font-medium">{t.name}</span>
                {t.note && (
                  <span className="block truncate text-caption text-muted-foreground">
                    {t.note}
                  </span>
                )}
              </span>
              {t.fill !== undefined && (
                <span aria-hidden className="absolute inset-x-0 bottom-0 h-1 bg-track">
                  <span className="bar-fill block h-full bg-bar" style={{ width: `${t.fill}%` }} />
                </span>
              )}
            </button>
          </Tip>
        </li>
      ))}
    </ul>
  )
}
