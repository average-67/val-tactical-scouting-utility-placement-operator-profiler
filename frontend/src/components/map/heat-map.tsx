import { useMemo } from 'react'
import { placeAt } from '@/lib/game/callouts'
import { percentOf } from '@/lib/stats/shapes'
import { heatPlaces, type HeatSpot } from '@/lib/map/heat'
import { HeatLayer, HeatLegend } from './heat-layer'
import { MapView } from './map-view'

const GRID = 20
const SIZE = 100 / GRID
const NAMED = 6

type HeatMapProps = {
  map: string
  cells: HeatSpot[]
  unit: string
  active?: string
  onHover: (name?: string) => void
}

export function HeatMap({ map, cells, unit, active, onHover }: HeatMapProps) {
  const top = Math.max(1, ...cells.map((c) => c.count))
  const counts = new Map(heatPlaces(map, cells, NAMED).map((p) => [p.name, percentOf(p.share)]))
  // the callers build `cells` on every render: repaint only when a number changed
  const key = JSON.stringify(cells)
  const points = useMemo(
    () => (JSON.parse(key) as HeatSpot[]).map((c) => ({ u: c.u, v: c.v, w: c.count })),
    [key],
  )
  return (
    <MapView
      map={map}
      points={[]}
      unit={unit}
      counts={counts}
      caption={cells.length > 0 && <HeatLegend top={top} unit={unit} />}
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
                  x={c.u * 100 - SIZE / 2}
                  y={c.v * 100 - SIZE / 2}
                  width={SIZE}
                  height={SIZE}
                  className="glide fill-foreground"
                  fillOpacity={active === name ? 0.22 : 0}
                  onPointerEnter={() => onHover(name)}
                  onPointerLeave={() => onHover(undefined)}
                >
                  <title>{`${name}: ${c.count} ${unit}`}</title>
                </rect>
              )
            })}
          </svg>
        </>
      }
    />
  )
}
