import { type ReactNode, type RefObject, useEffect, useMemo, useState } from 'react'
import { useOutline } from '@/api/generated'
import type { Rate } from '@/api/generated'
import { ok } from '@/lib/query/api'
import { placeLabels, placeTags } from '@/lib/map/label-layout'
import { staleUnlessOk } from '@/lib/query/query'
import { nearestPoint } from './heat-layer'
import { type MapArea, useMapZoom } from './map-zoom'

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
  map: string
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
  map,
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
  const outline = useOutline(map, { query: { staleTime: staleUnlessOk(Infinity) } })
  const o = ok(outline.data)
  const areas = useMemo<MapArea[]>(
    () =>
      o
        ? [...o.callouts]
            .sort((a, b) => Number(/spawn/i.test(a.name)) - Number(/spawn/i.test(b.name)))
            .map((c) => ({
              name: c.name,
              u: ((c.cell % o.callout_grid) + 0.5) / o.callout_grid,
              v: (Math.floor(c.cell / o.callout_grid) + 0.5) / o.callout_grid,
            }))
        : [],
    [o],
  )
  const zoom = useMapZoom(areas)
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
  const labels = o ? placeLabels(o.callouts, o.callout_grid, width, zoom.view) : []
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
          labels.map((l) => ({ x: l.x, y: l.y, hw: (l.name.length * 6.6 + 10) / 2 })),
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
    labels,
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
