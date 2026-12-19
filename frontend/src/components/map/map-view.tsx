import type { ReactNode } from 'react'
import { mapTitle, sideTone, sideWord } from '@/lib/text/format'
import { percentText } from '@/lib/stats/rate'
import { cn } from '@/lib/utils'
import type { Shot } from '@/lib/map/layer'
import { MAPS, mapImage } from '@/lib/game/val-assets'
import { AbilityIcon } from '@/components/shared/icons'
import { Seg } from '@/components/shared/layout'
import { AgentIcon } from '@/components/shared/agent-icon'
import { HeatLayer, HeatLegend } from './heat-layer'
import { KillLines } from './kill-lines'
import { KEEP_SIZE, MapTip, ZoomFrame } from './map-zoom'
import { biggestText } from './map-legend'
import { type MapMode, type MapPoint, type MapSide, useMapView } from './use-map-view'

export type { MapPoint }

const MODES = [
  ['dots', 'Dots'],
  ['icons', 'Icons'],
  ['heat', 'Heat'],
] as const
const SIDES = [
  ['both', 'Both sides'],
  ['attacker', 'Attack'],
  ['defender', 'Defence'],
] as const

const sideColour = (s?: string) => `var(--${sideTone(s)})`

export function MapView({
  map,
  points,
  max,
  unit,
  mode: modeProp,
  defaultMode = 'dots',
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
}: {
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
}) {
  const {
    zoom,
    mode,
    setMode,
    hovered,
    hasSides,
    shown,
    top,
    active,
    tags,
    size,
    heatPoints,
    nearest,
    ordered,
    rovingId,
    setRoving,
    set,
  } = useMapView({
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
  const kept = (shots ?? []).filter((s) => !side || side === 'both' || s.side === side)
  const isLit = (p: MapPoint) => !!lit && (p.abilities ?? [p.ability]).includes(lit)
  const LEGEND = (
    <div
      className={cn(
        'flex flex-wrap items-center gap-x-4 gap-y-1 text-caption text-faint',
        bare ? 'mt-3' : 'mb-3',
      )}
    >
      {mode === 'heat' ? (
        <HeatLegend max={biggestText(shown, top)} unit={`${unit} in one cell`} />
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
            {biggestText(shown, top) && `, biggest ${biggestText(shown, top)}`}
          </span>
        </>
      )}
      {kept.length > 0 && (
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
  return (
    <div className={cn('w-full max-w-[640px]', className)}>
      {!bare && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          {onSide && hasSides ? (
            <Seg label="Side" value={side ?? 'both'} options={SIDES} onChange={onSide} />
          ) : (
            <span />
          )}
          {!modeProp && <Seg label="Map view" value={mode} options={MODES} onChange={setMode} />}
        </div>
      )}
      {!bare && LEGEND}
      <ZoomFrame
        zoom={zoom}
        label={`${mapTitle(map)} minimap`}
        ui={bare ? 'hover' : 'always'}
        className={cn(
          'aspect-square w-full rounded-lg bg-raised',
          mode === 'heat' && 'cursor-crosshair',
        )}
        overlay={
          <>
            {tags.map((t) => (
              <span
                key={t.text + t.x}
                className="absolute -translate-x-1/2 -translate-y-1/2 rounded-sm bg-background/80 px-1 text-[12px] leading-4 font-medium whitespace-nowrap text-foreground xn"
                style={{ left: t.x, top: t.y }}
              >
                {t.text}
              </span>
            ))}
            {mode === 'heat' &&
              lit &&
              shown.filter(isLit).map((p) => {
                const w = zoom.toScreen(p.u, p.v)
                return (
                  <span
                    key={p.id}
                    aria-hidden
                    className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-foreground"
                    style={{
                      left: `${w.fx * 100}%`,
                      top: `${w.fy * 100}%`,
                      width: `${(100 / grid) * zoom.view.s}%`,
                      height: `${(100 / grid) * zoom.view.s}%`,
                    }}
                  />
                )
              })}
            {mode === 'heat' &&
              active &&
              (() => {
                const w = zoom.toScreen(active.u, active.v)
                return (
                  <span
                    aria-hidden
                    className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-foreground"
                    style={{
                      left: `${w.fx * 100}%`,
                      top: `${w.fy * 100}%`,
                      width: `${(100 / grid) * zoom.view.s}%`,
                      height: `${(100 / grid) * zoom.view.s}%`,
                    }}
                  />
                )
              })()}
            {active &&
              (() => {
                const w = zoom.toScreen(active.u, active.v)
                return (
                  <MapTip fx={w.fx} fy={w.fy}>
                    <div className="flex items-center gap-1.5 font-medium text-foreground">
                      {active.agent && <AgentIcon name={active.agent} size={18} />}
                      {active.ability && <AbilityIcon ability={active.ability} size={16} />}
                      <span>{active.label}</span>
                    </div>
                    <div className="mt-1 text-muted-foreground">
                      {active.rate ? (
                        <>
                          <span className="font-medium text-foreground">
                            {percentText(active.rate)}
                          </span>{' '}
                          <span className="xn">
                            {active.rate.x}/{active.rate.n} {active.rate.unit}
                          </span>
                          {active.rate.thin && ', few games'}
                        </>
                      ) : (
                        <span className="xn">
                          {active.weight}
                          {active.of ? `/${active.of}` : ''} {unit}
                        </span>
                      )}
                      {active.side && <span>, {sideWord(active.side)}</span>}
                    </div>
                    {active.tip}
                    {onSelect && (
                      <div className="mt-1 text-caption text-faint">
                        {selected === active.id ? 'Pinned: click to unpin' : 'Click to pin'}
                      </div>
                    )}
                  </MapTip>
                )
              })()}
          </>
        }
        onClick={(e) => {
          if (mode !== 'heat') return onSelect?.(undefined)
          const n = nearest(e)
          onSelect?.(n && n.id !== selected ? n.id : undefined)
        }}
        onPointerMove={mode === 'heat' ? (e) => set(nearest(e)?.id) : undefined}
        onMouseLeave={mode === 'heat' ? () => set(undefined) : undefined}
      >
        {MAPS.has(map) ? (
          <img
            src={mapImage(map)}
            alt={`${mapTitle(map)} minimap`}
            className={cn(
              'absolute inset-0 size-full opacity-80',
              mode === 'heat' && 'opacity-60 saturate-50 [[data-theme=light]_&]:opacity-50',
            )}
          />
        ) : (
          <span className="absolute bottom-2 left-3 text-caption text-faint">
            No minimap image for {mapTitle(map)}
          </span>
        )}
        {mode === 'heat' && (
          <HeatLayer points={heatPoints} max={top} radius={1.35 / grid} detail={zoom.detail} />
        )}
        {kept.length > 0 && <KillLines shots={kept} label={`${mapTitle(map)} kill lines`} />}
        <div
          role="group"
          aria-label={`${mapTitle(map)} marks`}
          className="pointer-events-none absolute inset-0"
        >
          {ordered.map((p) => {
            const d = size(p)
            const on = hovered === p.id || selected === p.id || isLit(p)
            return (
              <button
                key={p.id}
                className={cn(
                  'absolute grid -translate-x-1/2 -translate-y-1/2 pointer-events-auto cursor-pointer place-items-center rounded-full border-2 border-background text-[12px] font-semibold text-primary-foreground transition-[width,height] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                  mode === 'icons' && 'bg-card',
                  mode === 'heat' &&
                    '!pointer-events-none border-transparent opacity-0 focus-visible:opacity-100',
                  on && 'z-10 ring-2 ring-foreground',
                  p.ring && !on && 'ring-2 ring-foreground/60',
                  mode !== 'heat' && (selected || lit) && !on && selected !== p.id && 'opacity-45',
                )}
                type="button"
                aria-label={`${mode === 'dots' && p.badge !== undefined && d >= 18 ? `${p.badge}. ` : ''}${p.label}${p.side ? `, ${sideWord(p.side)}` : ''}${p.rate ? `, ${p.rate.x} of ${p.rate.n} ${p.rate.unit}` : ''}`}
                aria-pressed={selected === p.id}
                data-mark=""
                tabIndex={mode !== 'heat' && shown.length <= 60 ? 0 : p.id === rovingId ? 0 : -1}
                onKeyDown={(e) => {
                  if (e.altKey || e.ctrlKey || e.metaKey) return
                  if (e.key === 'Escape' && selected) {
                    e.preventDefault()
                    onSelect?.(undefined)
                    return
                  }
                  const marks = [
                    ...e.currentTarget.parentElement!.querySelectorAll<HTMLButtonElement>(
                      '[data-mark]',
                    ),
                  ]
                  const at = marks.indexOf(e.currentTarget)
                  const next = {
                    ArrowRight: at + 1,
                    ArrowDown: at + 1,
                    ArrowLeft: at - 1,
                    ArrowUp: at - 1,
                    Home: 0,
                    End: marks.length - 1,
                  }[e.key]
                  if (next === undefined || next === at || !marks[next]) return
                  marks[next].focus()
                  e.preventDefault()
                }}
                onClick={(e) => {
                  e.stopPropagation()
                  onSelect?.(selected === p.id ? undefined : p.id)
                }}
                onMouseEnter={() => set(p.id)}
                onMouseLeave={() => set(undefined)}
                onFocus={() => {
                  setRoving(p.id)
                  set(p.id)
                }}
                onBlur={() => set(undefined)}
                style={{
                  left: `${p.u * 100}%`,
                  top: `${p.v * 100}%`,
                  width: on ? d + 6 : d,
                  height: on ? d + 6 : d,
                  ...KEEP_SIZE,
                  background: mode === 'dots' ? sideColour(p.side) : undefined,
                  opacity: mode === 'dots' ? 0.85 : undefined,
                }}
              >
                {mode === 'dots' && p.badge !== undefined && d >= 18 && <span>{p.badge}</span>}
                {mode === 'icons' &&
                  (p.ability ? (
                    <AbilityIcon ability={p.ability} size={d - 8} className="!bg-foreground" />
                  ) : p.agent ? (
                    <AgentIcon name={p.agent} size={d - 4} />
                  ) : null)}
                {mode === 'icons' && p.side && (
                  <span
                    aria-hidden
                    className="absolute -right-0.5 -bottom-0.5 size-2 rounded-full border border-background"
                    style={{ background: sideColour(p.side) }}
                  />
                )}
              </button>
            )
          })}
        </div>
      </ZoomFrame>
      {bare && LEGEND}
    </div>
  )
}
