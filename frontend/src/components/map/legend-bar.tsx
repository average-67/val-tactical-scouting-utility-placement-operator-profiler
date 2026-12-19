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
  bare?: boolean
  hint?: ReactNode
}

export function LegendBar({ mode, shown, top, unit, hasSides, bare, hint }: LegendBarProps) {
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
      <span>
        {shown.length} {shown.length === 1 ? 'mark' : 'marks'}, tap or focus for numbers, tap to
        pin, arrow keys move between marks
      </span>
      {hint}
    </div>
  )
}
