import { type ReactNode, useMemo } from 'react'
import { placeAt } from '@/lib/game/callouts'
import { tipOn } from '@/lib/app/tips/tips'
import { countText, percentText } from '@/lib/stats/shapes'
import { capitalise } from '@/lib/text/format'
import { unitCount } from '@/lib/text/units'
import { heatPlaces, type HeatSpot } from '@/lib/map/heat'
import { HeatLayer } from './heat-layer'
import { HeatLegend } from './heat-legend'
import { MapView, type MapPoint } from '@/components/map/map-view'

const GRID = 20
const SIZE = 100 / GRID
const NAMED = 6

type HeatMapProps = {
  map: string
  cells: HeatSpot[]
  unit: string
  active?: string
  onHover: (name?: string) => void
  faces?: MapPoint[]
  className?: string
  marks?: ReactNode
}

export function HeatMap({
  map,
  cells,
  unit,
  active,
  onHover,
  faces = [],
  className,
  marks,
}: HeatMapProps) {
  const top = Math.max(1, ...cells.map((c) => c.count))
  const total = cells.reduce((n, c) => n + c.count, 0)
  const counts = new Map(heatPlaces(map, cells, NAMED).map((p) => [p.name, percentText(p.share)]))
  const key = JSON.stringify(cells)
  const points = useMemo(
    () => (JSON.parse(key) as HeatSpot[]).map((c) => ({ u: c.u, v: c.v, w: c.count })),
    [key],
  )
  return (
    <div className="min-w-0">
      {cells.length > 0 && <HeatLegend most={`${unitCount(top, unit)} in one spot`} />}
      <MapView
        map={map}
        points={faces}
        unit={unit}
        hover={active}
        onHover={onHover}
        className={className}
        counts={counts}
        layer={
          <>
            <HeatLayer points={points} max={top} radius={1.05 / GRID} />
            <svg
              viewBox="0 0 100 100"
              role="img"
              aria-label={`Heatmap of ${unit}`}
              className="absolute inset-0 size-full"
            >
              {cells.map((c) => {
                const name = c.place ?? placeAt(map, c.u, c.v)
                return (
                  <rect
                    key={`${c.u}|${c.v}`}
                    {...tipOn<SVGRectElement>({
                      title: name,
                      sub: `${capitalise(unit)} in this spot`,
                      value: countText(c.count),
                      count: `of ${unitCount(total, unit)}`,
                    })}
                    x={c.u * 100 - SIZE / 2}
                    y={c.v * 100 - SIZE / 2}
                    width={SIZE}
                    height={SIZE}
                    className="glide fill-foreground"
                    fillOpacity={active === name ? 0.22 : 0}
                    onPointerEnter={() => onHover(name)}
                    onPointerLeave={() => onHover(undefined)}
                  />
                )
              })}
            </svg>
            {marks}
          </>
        }
      />
    </div>
  )
}
