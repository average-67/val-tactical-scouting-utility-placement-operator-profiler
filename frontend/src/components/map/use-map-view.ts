import { type ReactNode, useRef, useState } from 'react'
import { type Share, Side } from '@/api/generated'

export const MapSide = { both: 'both', ...Side } as const
export type MapSide = (typeof MapSide)[keyof typeof MapSide]

// One mark on a minimap: a place (u, v in 0..1) with a value to rank and size it by.
export type MapPoint = {
  id: string
  u: number
  v: number
  weight: number
  side?: Side
  // a css colour for the mark when the side does not tell the groups apart
  colour?: string
  agent?: string
  ability?: string
  abilities?: string[]
  weapon?: string
  // printed under the mark: who it is
  tag?: string
  label: string
  rate?: Share
  // the numbers line of the tip when a rate does not say it
  value?: ReactNode
  of?: number
  tip?: ReactNode
  ring?: boolean
}

export const MAP_LIMIT = 10

export const isLit = (p: MapPoint, lit?: string) =>
  !!lit && (p.abilities ?? [p.ability]).includes(lit)

// The marks to draw: the biggest `limit`, in reading order so the arrow keys walk top to bottom.
export const topMarks = (points: MapPoint[], limit = MAP_LIMIT) =>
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
  const marks = useRef(new Map<string, HTMLButtonElement>())
  const hovered = hover ?? local
  const inSide = points.filter((p) => !side || side === MapSide.both || !p.side || p.side === side)
  const drawn = topMarks(inSide, limit)
  const top = max ?? Math.max(1, ...drawn.map((p) => p.weight))
  const ordered = [...drawn].sort((a, b) => a.v - b.v || a.u - b.u)
  const active = drawn.find((p) => p.id === hovered) ?? drawn.find((p) => p.id === selected)
  return {
    hovered,
    hasSides: points.some((p) => p.side),
    all: inSide.length,
    drawn,
    top,
    ordered,
    active,
    set: (id?: string) => {
      setLocal(id)
      onHover?.(id)
    },
    registerMark: (id: string, el: HTMLButtonElement | null) => {
      if (el) marks.current.set(id, el)
      else marks.current.delete(id)
    },
    focusMark: (id: string) => marks.current.get(id)?.focus(),
  }
}
