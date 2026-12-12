import { type ReactNode, type RefObject, useEffect, useMemo, useState } from 'react'
import { useOutline } from '@/api/generated'
import type { Rate } from '@/api/generated'
import { mapTitle } from '@/lib/format'
import { cn } from '@/lib/utils'
import { MAPS } from '@/lib/val-assets'
import { AbilityIcon, Seg } from './dash'
import { AgentIcon } from './agent-icon'
import { HeatLayer, HeatLegend, nearestPoint } from './heat-layer'
import { KEEP_SIZE, type MapArea, MapTip, useMapZoom, ZoomFrame, type ZoomView } from './map-zoom'

/** One mark on the map: a cell where something happened, in the 0..1 frame (u across, v down) of the API. */
export type MapPoint = {
  id: string
  u: number
  v: number
  /** What the size and the density count: casts, rounds, positions. */
  weight: number
  side?: string
  agent?: string
  ability?: string
  /** One line naming the mark. */
  label: string
  /** The number as the tooltip states it, with its sample size. */
  rate?: Rate
  /** Total the weight is a part of, when there is no Rate: shown as weight/of. */
  of?: number
  /** Extra tooltip lines. */
  tip?: ReactNode
  /** Number drawn on the dot, to match a list beside the map. */
  badge?: number
  ring?: boolean
  /** Short note drawn on the map when the mark is one of the three biggest, e.g. "13 casts · 0:02". Default: its count with sample size. */
  tag?: string
}

export type MapMode = 'dots' | 'icons' | 'heat'
export type MapSide = 'both' | 'attacker' | 'defender'

const MODES = [['dots', 'Dots'], ['icons', 'Icons'], ['heat', 'Heat']] as const
const SIDES = [['both', 'Both sides'], ['attacker', 'Attack'], ['defender', 'Defence']] as const

/** Element width in px, so labels can be placed without overlap. */
function useWidth(ref: RefObject<HTMLDivElement | null>) {
  const [w, setW] = useState(520)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(() => setW(el.clientWidth || 520))
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref])
  return w
}

/** Callout labels in pixels; one too close to one already placed is skipped, so names never overlap. */
function placeLabels(callouts: { name: string; cell: number }[], grid: number, w: number, v: ZoomView) {
  const out: { name: string; x: number; y: number }[] = []
  for (const c of callouts) {
    const half = (c.name.length * 6.6 + 10) / 2
    const [fx, fy] = [(((c.cell % grid) + 0.5) / grid) * v.s + v.tx, ((Math.floor(c.cell / grid) + 0.5) / grid) * v.s + v.ty]
    if (fx < -0.02 || fx > 1.02 || fy < -0.02 || fy > 1.02) continue // panned out of view
    // a label at the border slides inward instead of being cut
    const x = Math.min(w - half - 2, Math.max(half + 2, fx * w))
    const y = Math.min(w - 9, Math.max(9, fy * w))
    if (out.every((p) => Math.abs(p.x - x) > half + (p.name.length * 6.6 + 10) / 2 || Math.abs(p.y - y) > 18)) out.push({ name: c.name, x, y })
  }
  return out
}

/** Tags for the three biggest clusters: first free spot (right, left, above, below) that clears every callout label and every earlier tag; none free, no tag. */
function placeTags(points: { u: number; v: number; text: string }[], taken: { x: number; y: number; hw: number }[], w: number) {
  const out: { text: string; x: number; y: number }[] = []
  const boxes = taken.map((t) => ({ x: t.x, y: t.y, hw: t.hw, hh: 9 }))
  for (const p of points) {
    const hw = p.text.length * 6.4 / 2 + 4
    const [px, py] = [p.u * w, p.v * w]
    for (const [dx, dy] of [[hw + 12, 0], [-hw - 12, 0], [0, -20], [0, 20]]) {
      const [x, y] = [px + dx, py + dy]
      if (x - hw < 2 || x + hw > w - 2 || y < 9 || y > w - 9) continue
      if (boxes.some((b) => Math.abs(b.x - x) < b.hw + hw && Math.abs(b.y - y) < b.hh + 9)) continue
      boxes.push({ x, y, hw, hh: 9 })
      out.push({ text: p.text, x, y })
      break
    }
  }
  return out
}

const sideColour = (s?: string) => (s === 'attacker' ? 'var(--side-1)' : s === 'defender' ? 'var(--side-2)' : 'var(--chart-1)')
const sideName = (s?: string) => (s === 'attacker' ? 'attack' : s === 'defender' ? 'defence' : '')

/**
 * The one minimap of the app. Calm: nothing moves on its own. Hover a mark for its numbers, click to pin it
 * (the page filters its list on `selected`), hover a list row and pass its id as `hover` to light the mark.
 * `max` is the weight that fills the biggest mark; pass the same value to maps shown side by side.
 */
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
  onHover,
  selected,
  onSelect,
  grid = 20,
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
  onHover?: (id?: string) => void
  selected?: string
  onSelect?: (id?: string) => void
  /** Cells per side of the layer: sets the blur radius of the heat view. */
  grid?: number
  hint?: ReactNode
  /** No side or view controls: for the small maps of the report. */
  bare?: boolean
  className?: string
}) {
  const outline = useOutline(map, { query: { staleTime: Infinity } })
  const o = outline.data?.status === 200 ? outline.data.data : undefined
  // the callouts (sites and spawns) are the places to zoom to, sites first
  const areas = useMemo<MapArea[]>(
    () => (o ? [...o.callouts].sort((a, b) => Number(/spawn/i.test(a.name)) - Number(/spawn/i.test(b.name))).map((c) => ({ name: c.name, u: ((c.cell % o.callout_grid) + 0.5) / o.callout_grid, v: (Math.floor(c.cell / o.callout_grid) + 0.5) / o.callout_grid })) : []),
    [o],
  )
  const zoom = useMapZoom(areas)
  const width = useWidth(zoom.frame)
  const [modeState, setMode] = useState<MapMode>(defaultMode)
  const mode = modeProp ?? modeState
  const [local, setLocal] = useState<string>()
  const hovered = hover ?? local
  const hasSides = points.some((p) => p.side)
  const shown = points.filter((p) => !side || side === 'both' || !p.side || p.side === side)
  const top = max ?? Math.max(1, ...shown.map((p) => p.weight))
  const active = shown.find((p) => p.id === hovered) ?? shown.find((p) => p.id === selected)
  const labels = o ? placeLabels(o.callouts, o.callout_grid, width, zoom.view) : []
  // the three biggest clusters, at least 0.12 of the map apart, named like a coach's sheet: "9/20 rounds"
  const tags = bare ? [] : (() => {
    const picked: MapPoint[] = []
    for (const p of [...shown].sort((a, b) => b.weight - a.weight)) {
      if (picked.length < 3 && p.weight > 0 && picked.every((q) => Math.hypot(q.u - p.u, q.v - p.v) > 0.12)) picked.push(p)
    }
    const text = (p: MapPoint) => p.tag ?? (p.rate ? `${p.rate.x}/${p.rate.n} ${p.rate.unit}` : `${p.weight}${p.of ? `/${p.of}` : ''} ${unit}`)
    const seen = picked.map((p) => ({ ...zoom.toScreen(p.u, p.v), text: text(p) })).filter((p) => p.fx >= 0 && p.fx <= 1 && p.fy >= 0 && p.fy <= 1)
    return placeTags(seen.map((p) => ({ u: p.fx, v: p.fy, text: p.text })), labels.map((l) => ({ x: l.x, y: l.y, hw: (l.name.length * 6.6 + 10) / 2 })), width)
  })()
  const size = (p: MapPoint) => Math.round((mode === 'icons' ? 22 : 10) + (mode === 'icons' ? 8 : 18) * Math.sqrt(p.weight / top))
  // keyed by content: callers rebuild `points` every render and the layer must not repaint on hover
  const heatKey = mode === 'heat' ? shown.map((p) => `${p.u},${p.v},${p.weight}`).join(';') : ''
  const heatPoints = useMemo(() => (heatKey ? heatKey.split(';').map((t) => { const [u, v, w] = t.split(',').map(Number); return { u, v, w } }) : []), [heatKey])
  const nearest = (e: React.MouseEvent<HTMLElement>) => {
    const { u, v } = zoom.at(e)
    return nearestPoint(shown, u, v, 1.1 / grid)
  }
  const set = (id?: string) => {
    setLocal(id)
    onHover?.(id)
  }
  const LEGEND = (
      <div className={cn('flex flex-wrap items-center gap-x-4 gap-y-1 text-caption text-faint', bare ? 'mt-3' : 'mb-3')}>
        {mode === 'heat' ? (
          <HeatLegend max={String(top)} unit={`${unit} in one cell`} />
        ) : (
          <>
            {hasSides && (
              <>
                <span className="flex items-center gap-1.5"><span aria-hidden className="size-2 rounded-full bg-side-1" />attack</span>
                <span className="flex items-center gap-1.5"><span aria-hidden className="size-2 rounded-full bg-side-2" />defence</span>
              </>
            )}
            <span>size: {unit}, biggest {top}</span>
          </>
        )}
        <span>{shown.length} {shown.length === 1 ? 'mark' : 'marks'}, hover for numbers, click to pin</span>
        {hint}
      </div>
  )
  return (
    <div className={cn('w-full max-w-[640px]', className)}>
      {!bare && <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        {onSide && hasSides ? <Seg label="Side" value={side ?? 'both'} options={SIDES} onChange={onSide} /> : <span />}
        {!modeProp && <Seg label="Map view" value={mode} options={MODES} onChange={setMode} />}
      </div>}
      {!bare && LEGEND}
      <ZoomFrame
        zoom={zoom}
        label={`${mapTitle(map)} minimap`}
        ui={bare ? 'hover' : 'always'}
        className={cn('aspect-square w-full rounded-lg bg-raised', mode === 'heat' && 'cursor-crosshair')}
        overlay={
          <>
            {labels.map((l) => (
              <span
                key={l.name}
                className="absolute -translate-x-1/2 -translate-y-1/2 text-[12px] leading-none whitespace-nowrap text-muted-foreground"
                style={{ left: l.x, top: l.y, textShadow: '0 0 3px var(--background), 0 0 3px var(--background), 0 0 2px var(--background)' }}
              >
                {l.name}
              </span>
            ))}
            {tags.map((t) => (
              <span
                key={t.text + t.x}
                className="absolute -translate-x-1/2 -translate-y-1/2 rounded-sm bg-background/80 px-1 text-[12px] leading-4 font-medium whitespace-nowrap text-foreground xn"
                style={{ left: t.x, top: t.y }}
              >
                {t.text}
              </span>
            ))}
            {mode === 'heat' && active && (() => {
              const w = zoom.toScreen(active.u, active.v)
              return <span aria-hidden className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-foreground" style={{ left: `${w.fx * 100}%`, top: `${w.fy * 100}%`, width: `${(100 / grid) * zoom.view.s}%`, height: `${(100 / grid) * zoom.view.s}%` }} />
            })()}
            {active && (() => {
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
                      <span className="font-medium text-foreground">{active.rate.hidden || !active.rate.n ? '–' : `${Math.round((100 * active.rate.x) / active.rate.n)}%`}</span> <span className="xn">{active.rate.x}/{active.rate.n} {active.rate.unit}</span>
                      {active.rate.thin && ', few games'}
                    </>
                  ) : (
                    <span className="xn">{active.weight}{active.of ? `/${active.of}` : ''} {unit}</span>
                  )}
                  {active.side && <span>, {sideName(active.side)}</span>}
                </div>
                {active.tip}
                {onSelect && <div className="mt-1 text-caption text-faint">{selected === active.id ? 'Pinned: click to unpin' : 'Click to pin'}</div>}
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
          <img src={`/val/map-${map}.webp`} alt={`${mapTitle(map)} minimap`} className={cn('absolute inset-0 size-full opacity-80', mode === 'heat' && 'opacity-60 saturate-50 [[data-theme=light]_&]:opacity-50')} />
        ) : (
          <span className="absolute bottom-2 left-3 text-caption text-faint">No minimap image for {mapTitle(map)}</span>
        )}
        {mode === 'heat' && <HeatLayer points={heatPoints} max={top} radius={1.35 / grid} detail={zoom.detail} />}
        {mode !== 'heat' && shown.map((p) => {
          const d = size(p)
          const on = hovered === p.id || selected === p.id
          return (
            <button
              key={p.id}
              type="button"
              aria-label={`${mode === 'dots' && p.badge !== undefined && d >= 18 ? `${p.badge}. ` : ''}${p.label}${p.rate ? `, ${p.rate.x} of ${p.rate.n} ${p.rate.unit}` : ''}`}
              aria-pressed={selected === p.id}
              tabIndex={shown.length <= 60 ? 0 : -1}
              onClick={(e) => {
                e.stopPropagation()
                onSelect?.(selected === p.id ? undefined : p.id)
              }}
              onMouseEnter={() => set(p.id)}
              onMouseLeave={() => set(undefined)}
              onFocus={() => set(p.id)}
              onBlur={() => set(undefined)}
              className={cn(
                'absolute grid -translate-x-1/2 -translate-y-1/2 cursor-pointer place-items-center rounded-full border-2 border-background text-[12px] font-semibold text-primary-foreground transition-[width,height] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                mode === 'icons' && 'bg-card',
                on && 'z-10 ring-2 ring-foreground',
                p.ring && !on && 'ring-2 ring-foreground/60',
                selected && !on && selected !== p.id && 'opacity-45',
              )}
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
              {mode === 'icons' && (p.ability ? <AbilityIcon ability={p.ability} size={d - 8} className="!bg-foreground" /> : p.agent ? <AgentIcon name={p.agent} size={d - 4} /> : null)}
              {mode === 'icons' && p.side && <span aria-hidden className="absolute -right-0.5 -bottom-0.5 size-2 rounded-full border border-background" style={{ background: sideColour(p.side) }} />}
            </button>
          )
        })}
      </ZoomFrame>
      {bare && LEGEND}
    </div>
  )
}
