import { useLayoutEffect, useRef, useState } from 'react'
import { type Share, Side } from '@/api/generated'
import { grown } from '@/lib/app/grow'
import type { TipChart, TipRow } from '@/lib/stats/tip'
import { layOut } from './mark-logic'

export const MapSide = { both: 'both', ...Side } as const
export type MapSide = (typeof MapSide)[keyof typeof MapSide]

export type MapPoint = {
  id: string
  u: number
  v: number
  weight: number
  side?: Side
  colour?: string
  agent?: string
  ability?: string
  abilities?: string[]
  weapon?: string
  tag?: string
  label: string
  rate?: Share
  of?: number
  rows?: TipRow[]
  chart?: TipChart
  ring?: boolean
}

export const MAP_LIMIT = 10

export const isLit = (p: MapPoint, lit?: string) =>
  !!lit && (p.abilities ?? [p.ability]).includes(lit)

const topMarks = (points: MapPoint[], limit = MAP_LIMIT) =>
  points
    .filter((p) => p.weight > 0)
    .sort((a, b) => b.weight - a.weight)
    .slice(0, limit)

type Options = {
  points: MapPoint[]
  max?: number
  side?: MapSide
  limit?: number
  hover?: string
  onHover?: (id?: string) => void
  selected?: string
}

export function useMapView({ points, max, side, limit, hover, onHover, selected }: Options) {
  const [local, setLocal] = useState<string>()
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const read = () => setWidth((known) => el.clientWidth / grown() || known || 600)
    read()
    const sizes = new ResizeObserver(read)
    sizes.observe(el)
    return () => sizes.disconnect()
  }, [])
  const buttons = useRef(new Map<string, HTMLButtonElement>())
  const hovered = hover ?? local
  const inSide = points.filter((p) => !side || side === MapSide.both || !p.side || p.side === side)
  const kept = width ? topMarks(inSide, limit) : []
  const top = max ?? Math.max(1, ...kept.map((p) => p.weight))
  const { marks: drawn, names, taken } = layOut(kept, top, width)
  const ordered = [...drawn].sort((a, b) => a.v - b.v || a.u - b.u)
  const active = drawn.find((p) => p.id === hovered) ?? drawn.find((p) => p.id === selected)
  return {
    box,
    width,
    hovered,
    hasSides: points.some((p) => p.side),
    drawn,
    names,
    taken,
    top,
    ordered,
    active,
    set: (id?: string) => {
      setLocal(id)
      onHover?.(id)
    },
    registerMark: (id: string, el: HTMLButtonElement | null) => {
      if (el) buttons.current.set(id, el)
      else buttons.current.delete(id)
    },
    focusMark: (id: string) => buttons.current.get(id)?.focus(),
  }
}
