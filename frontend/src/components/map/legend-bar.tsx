import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { HeatLegend } from './heat-layer'
import { biggestText } from './map-legend'
import { MapMode, type MapPoint } from './use-map-view'

type LegendBarProps = {
  mode: MapMode
  shown: MapPoint[]
  top: number
  unit: string
  hasSides: boolean
  hasShots?: boolean
  bare?: boolean
  hint?: ReactNode
}

export function LegendBar({
  mode,
  shown,
  top,
  unit,
  hasSides,
  hasShots,
  bare,
  hint,
}: LegendBarProps) {
  const biggest = biggestText(shown, top)
  return (
    <div
      className={cn(
        'flex flex-wrap items-center gap-x-4 gap-y-1 text-caption text-faint',
        bare ? 'mt-3' : 'mb-3',
      )}
    >
      {mode === MapMode.heat ? (
        <HeatLegend max={biggest} unit={`${unit} in one cell`} />
      ) : (
        <>
          {hasSides && (
            <>
              <span className="flex items-center gap-1.5">
                <span aria-hidden className="size-2 rounded-full bg-side-1" />
                attack
              </span>
              <span className="flex items-center gap-1.5">
                <span aria-hidden className="size-2 rounded-full bg-side-2" />
                defence
              </span>
            </>
          )}
          <span>
            size: {unit}
            {biggest && `, biggest ${biggest}`}
          </span>
        </>
      )}
      {hasShots && (
        <span className="flex items-center gap-1.5">
          <svg aria-hidden viewBox="0 0 24 8" className="h-2 w-6">
            <line x1="5" y1="4" x2="24" y2="4" stroke="currentColor" strokeWidth="1.5" />
            <circle cx="4" cy="4" r="3" fill="currentColor" />
          </svg>
          lines: where the shot came from and where the victim fell
        </span>
      )}
      <span>
        {shown.length} {shown.length === 1 ? 'mark' : 'marks'}, tap or focus for numbers, tap to
        pin, arrow keys move between marks
      </span>
      {hint}
    </div>
  )
}
