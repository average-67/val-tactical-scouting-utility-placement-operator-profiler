import { type ReactNode, type RefObject, useEffect, useMemo, useState } from 'react'
import type { Rate } from '@/api/generated'
import { placeTags } from '@/lib/map/label-layout'
import { nearestPoint } from './heat-layer'
import { useMapZoom } from './map-zoom'

export type MapPoint = {
  id: string
  u: number
  v: number
  weight: number
  side?: string
  agent?: string
  ability?: string
  abilities?: string[]
  label: string
  rate?: Rate
  of?: number
  tip?: ReactNode
  badge?: number
  ring?: boolean
  tag?: string
}

export type MapMode = 'dots' | 'icons' | 'heat'
export type MapSide = 'both' | 'attacker' | 'defender'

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
}: Options) {
  const zoom = useMapZoom()
  const width = useWidth(zoom.frame)
  const [modeState, setMode] = useState<MapMode>(defaultMode)
  const mode = modeProp ?? modeState
  const [local, setLocal] = useState<string>()
  const [roving, setRoving] = useState<string>()
  const hovered = hover ?? local
  const hasSides = points.some((p) => p.side)
  const shown = points.filter((p) => !side || side === 'both' || !p.side || p.side === side)
  const top = max ?? Math.max(1, ...shown.map((p) => p.weight))
  const active = shown.find((p) => p.id === hovered) ?? shown.find((p) => p.id === selected)
  const tags = bare
    ? []
    : (() => {
        const picked: MapPoint[] = []
        for (const p of [...shown].sort((a, b) => b.weight - a.weight)) {
          if (
            picked.length < 3 &&
            p.weight > 0 &&
            picked.every((q) => Math.hypot(q.u - p.u, q.v - p.v) > 0.12)
          )
            picked.push(p)
        }
        const text = (p: MapPoint) =>
          p.tag ??
          (p.rate
            ? `${p.rate.x}/${p.rate.n} ${p.rate.unit}`
            : `${p.weight}${p.of ? `/${p.of}` : ''} ${unit}`)
        const seen = picked
          .map((p) => ({ ...zoom.toScreen(p.u, p.v), text: text(p) }))
          .filter((p) => p.fx >= 0 && p.fx <= 1 && p.fy >= 0 && p.fy <= 1)
        return placeTags(
          seen.map((p) => ({ u: p.fx, v: p.fy, text: p.text })),
          [],
          width,
        )
      })()
  const size = (p: MapPoint) =>
    Math.round(
      (mode === 'icons' ? 22 : 10) + (mode === 'icons' ? 8 : 18) * Math.sqrt(p.weight / top),
    )
  const heatKey = mode === 'heat' ? shown.map((p) => `${p.u},${p.v},${p.weight}`).join(';') : ''
  const heatPoints = useMemo(
    () =>
      heatKey
        ? heatKey.split(';').map((t) => {
            const [u, v, w] = t.split(',').map(Number)
            return { u, v, w }
          })
        : [],
    [heatKey],
  )
  const nearest = (e: React.MouseEvent<HTMLElement>) => {
    const { u, v } = zoom.at(e)
    return nearestPoint(shown, u, v, 1.1 / grid)
  }
  const ordered = [...shown].sort((a, b) => a.v - b.v || a.u - b.u)
  const rovingId = ordered.some((p) => p.id === roving) ? roving : ordered[0]?.id
  const set = (id?: string) => {
    setLocal(id)
    onHover?.(id)
  }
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
  }
}
