import { type ReactNode, type RefObject, useEffect, useRef, useState } from 'react'
import type { MouseEvent } from 'react'
import { type Share, Side } from '@/api/generated'
import { placeTags } from '@/lib/map/label-layout'
import { type HeatPoint, nearestPoint } from './heat-layer'
import { type MapZoom, useMapZoom } from './map-zoom'

export const MapMode = { dots: 'dots', icons: 'icons', heat: 'heat' } as const
export type MapMode = (typeof MapMode)[keyof typeof MapMode]

export const MapSide = { both: 'both', ...Side } as const
export type MapSide = (typeof MapSide)[keyof typeof MapSide]

export type MapPoint = {
  id: string
  u: number
  v: number
  weight: number
  side?: Side
  agent?: string
  ability?: string
  abilities?: string[]
  label: string
  rate?: Share
  of?: number
  tip?: ReactNode
  badge?: number
  ring?: boolean
  tag?: string
}

export type PlacedTag = ReturnType<typeof placeTags>[number]
type Screen = { fx: number; fy: number }

const MAX_TAGS = 3
const TAG_GAP = 0.12
const FALLBACK_WIDTH = 520

function useWidth(ref: RefObject<HTMLDivElement | null>) {
  const [w, setW] = useState(FALLBACK_WIDTH)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(() => setW(el.clientWidth || FALLBACK_WIDTH))
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref])
  return w
}

export const isLit = (p: MapPoint, lit?: string) =>
  !!lit && (p.abilities ?? [p.ability]).includes(lit)

export const tagText = (p: MapPoint, unit: string) =>
  p.tag ??
  (p.rate
    ? `${p.rate.count} of ${p.rate.total} ${unit}`
    : `${p.weight}${p.of ? `/${p.of}` : ''} ${unit}`)

export function pickTags(
  shown: MapPoint[],
  unit: string,
  toScreen: (u: number, v: number) => Screen,
  width: number,
): PlacedTag[] {
  const picked: MapPoint[] = []
  for (const p of [...shown].sort((a, b) => b.weight - a.weight)) {
    if (
      picked.length < MAX_TAGS &&
      p.weight > 0 &&
      picked.every((q) => Math.hypot(q.u - p.u, q.v - p.v) > TAG_GAP)
    )
      picked.push(p)
  }
  const seen = picked
    .map((p) => ({ ...toScreen(p.u, p.v), text: tagText(p, unit) }))
    .filter((p) => p.fx >= 0 && p.fx <= 1 && p.fy >= 0 && p.fy <= 1)
  return placeTags(
    seen.map((p) => ({ u: p.fx, v: p.fy, text: p.text })),
    [],
    width,
  )
}

type Options = {
  points: MapPoint[]
  max?: number
  unit: string
  mode?: MapMode
  defaultMode: MapMode
  side?: MapSide
  hover?: string
  onHover?: (id?: string) => void
  selected?: string
  grid: number
  bare?: boolean
}

export type MapViewState = {
  zoom: MapZoom
  mode: MapMode
  setMode: (mode: MapMode) => void
  hovered?: string
  hasSides: boolean
  shown: MapPoint[]
  top: number
  active?: MapPoint
  tags: PlacedTag[]
  size: (p: MapPoint) => number
  heatPoints: HeatPoint[]
  nearest: (e: MouseEvent<HTMLElement>) => MapPoint | undefined
  ordered: MapPoint[]
  rovingId?: string
  setRoving: (id: string) => void
  set: (id?: string) => void
  registerMark: (id: string, el: HTMLButtonElement | null) => void
  focusMark: (id: string) => void
}

export function useMapView({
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
}: Options): MapViewState {
  const zoom = useMapZoom()
  const width = useWidth(zoom.frame)
  const [modeState, setMode] = useState<MapMode>(defaultMode)
  const mode = modeProp ?? modeState
  const [local, setLocal] = useState<string>()
  const [roving, setRoving] = useState<string>()
  const marks = useRef(new Map<string, HTMLButtonElement>())
  const hovered = hover ?? local
  const hasSides = points.some((p) => p.side)
  const shown = points.filter((p) => !side || side === MapSide.both || !p.side || p.side === side)
  const top = max ?? Math.max(1, ...shown.map((p) => p.weight))
  const active = shown.find((p) => p.id === hovered) ?? shown.find((p) => p.id === selected)
  const tags = bare ? [] : pickTags(shown, unit, zoom.toScreen, width)
  const size = (p: MapPoint) =>
    Math.round(
      (mode === MapMode.icons ? 22 : 10) +
        (mode === MapMode.icons ? 8 : 18) * Math.sqrt(p.weight / top),
    )
  const heatKey =
    mode === MapMode.heat ? shown.map((p) => `${p.u},${p.v},${p.weight}`).join(';') : ''
  const [heat, setHeat] = useState<{ key: string; points: HeatPoint[] }>({ key: '', points: [] })
  if (heat.key !== heatKey)
    setHeat({
      key: heatKey,
      points: heatKey ? shown.map((p) => ({ u: p.u, v: p.v, w: p.weight })) : [],
    })
  const heatPoints = heat.points
  const nearest = (e: MouseEvent<HTMLElement>) => {
    const at = zoom.at(e)
    return at && nearestPoint(shown, at.u, at.v, 1.1 / grid)
  }
  const ordered = [...shown].sort((a, b) => a.v - b.v || a.u - b.u)
  const rovingId = ordered.some((p) => p.id === roving) ? roving : ordered[0]?.id
  const set = (id?: string) => {
    setLocal(id)
    onHover?.(id)
  }
  const registerMark = (id: string, el: HTMLButtonElement | null) => {
    if (el) marks.current.set(id, el)
    else marks.current.delete(id)
  }
  const focusMark = (id: string) => marks.current.get(id)?.focus()
  return {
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
    registerMark,
    focusMark,
  }
}
