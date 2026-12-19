import type { ReactNode } from 'react'
import { mapTitle, SIDE_LABEL } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import type { Shot } from '@/lib/map/layer'
import { MAPS, mapImage } from '@/lib/game/val-assets'
import { Seg } from '@/components/shared/layout'
import { HeatLayer } from './heat-layer'
import { KillLines } from './kill-lines'
import { LegendBar } from './legend-bar'
import { MapMark } from './map-mark'
import { MapOverlay } from './map-overlay'
import { ZoomFrame } from './map-zoom'
import { MapMode, type MapPoint, MapSide, isLit, useMapView } from './use-map-view'

export type { MapPoint }

const MODES: readonly (readonly [MapMode, string])[] = [
  [MapMode.dots, 'Dots'],
  [MapMode.icons, 'Icons'],
  [MapMode.heat, 'Heat'],
]
const SIDES: readonly (readonly [MapSide, string])[] = [
  [MapSide.both, 'Both sides'],
  [MapSide.attacker, SIDE_LABEL[MapSide.attacker]],
  [MapSide.defender, SIDE_LABEL[MapSide.defender]],
]

export type MapViewProps = {
  map: string
  points: MapPoint[]
  max?: number
  unit: string
  mode?: MapMode
  defaultMode?: MapMode
  side?: MapSide
  onSide?: (s: MapSide) => void
  hover?: string
  lit?: string
  onHover?: (id?: string) => void
  selected?: string
  onSelect?: (id?: string) => void
  grid?: number
  shots?: Shot[]
  hint?: ReactNode
  bare?: boolean
  className?: string
}

export function MapView({
  map,
  points,
  max,
  unit,
  mode: modeProp,
  defaultMode = MapMode.dots,
  side,
  onSide,
  hover,
  lit,
  onHover,
  selected,
  onSelect,
  grid = 20,
  shots,
  hint,
  bare,
  className,
}: MapViewProps) {
  const view = useMapView({
    points,
    max,
    unit,
    mode: modeProp,
    defaultMode,
    side,
    hover,
    onHover,
    selected,
    grid,
    bare,
  })
  const { zoom, mode, hovered, shown, top, ordered } = view
  const heat = mode === MapMode.heat
  const kept = (shots ?? []).filter((s) => !side || side === MapSide.both || s.side === side)
  const legend = (
    <LegendBar
      mode={mode}
      shown={shown}
      top={top}
      unit={unit}
      hasSides={view.hasSides}
      hasShots={kept.length > 0}
      bare={bare}
      hint={hint}
    />
  )
  return (
    <div className={cn('w-full max-w-[640px]', className)}>
      {!bare && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          {onSide && view.hasSides ? (
            <Seg label="Side" value={side ?? MapSide.both} options={SIDES} onChange={onSide} />
          ) : (
            <span />
          )}
          {!modeProp && (
            <Seg label="Map view" value={mode} options={MODES} onChange={view.setMode} />
          )}
        </div>
      )}
      {!bare && legend}
      <ZoomFrame
        zoom={zoom}
        label={`${mapTitle(map)} minimap`}
        ui={bare ? 'hover' : 'always'}
        className={cn('aspect-square w-full rounded-lg bg-raised', heat && 'cursor-crosshair')}
        overlay={
          <MapOverlay
            view={view}
            lit={lit}
            grid={grid}
            unit={unit}
            selected={selected}
            pinnable={!!onSelect}
          />
        }
        onClick={(e) => {
          if (!heat) return onSelect?.(undefined)
          const n = view.nearest(e)
          onSelect?.(n && n.id !== selected ? n.id : undefined)
        }}
        onPointerMove={heat ? (e) => view.set(view.nearest(e)?.id) : undefined}
        onMouseLeave={heat ? () => view.set(undefined) : undefined}
      >
        {MAPS.has(map) ? (
          <img
            src={mapImage(map)}
            alt={`${mapTitle(map)} minimap`}
            className={cn(
              'absolute inset-0 size-full opacity-80',
              heat && 'opacity-60 saturate-50 [[data-theme=light]_&]:opacity-50',
            )}
          />
        ) : (
          <span className="absolute bottom-2 left-3 text-caption text-faint">
            No minimap image for {mapTitle(map)}
          </span>
        )}
        {heat && (
          <HeatLayer points={view.heatPoints} max={top} radius={1.35 / grid} detail={zoom.detail} />
        )}
        {kept.length > 0 && <KillLines shots={kept} label={`${mapTitle(map)} kill lines`} />}
        <div
          role="group"
          aria-label={`${mapTitle(map)} marks`}
          className="pointer-events-none absolute inset-0"
        >
          {ordered.map((p, index) => {
            const on = hovered === p.id || selected === p.id || isLit(p, lit)
            return (
              <MapMark
                key={p.id}
                point={p}
                mode={mode}
                size={view.size(p)}
                index={index}
                count={ordered.length}
                on={on}
                dim={!heat && !!(selected || lit) && !on && selected !== p.id}
                pinned={selected === p.id}
                hasPin={!!selected}
                roving={p.id === view.rovingId}
                register={view.registerMark}
                onSelect={onSelect}
                onHover={view.set}
                onRove={view.setRoving}
                onMove={(i) => view.focusMark(ordered[i].id)}
              />
            )
          })}
        </div>
      </ZoomFrame>
      {bare && legend}
    </div>
  )
}
