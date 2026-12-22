import type { Side } from '@/api/generated'
import { sideTone, sideWord } from '@/lib/text/format'
import type { Taken } from '@/lib/game/callouts'
import type { MapPoint } from './use-map-view'

export const sideColour = (s?: Side) => `var(--${sideTone(s)})`

export const markLabel = (p: MapPoint, unit: string) =>
  `${p.label}${p.side ? `, ${sideWord(p.side)}` : ''}${p.rate ? `, ${p.rate.count} of ${p.rate.total} ${unit}` : ''}`

// The width of a mark in pixels: `k` is its share of the biggest one.
export const markSize = (icon: boolean, k: number) => Math.round(icon ? 22 + 12 * k : 10 + 16 * k)

const TAG_U = 0.09
const TAG_V = 0.055

// The marks whose name can be printed: the biggest first, none so near one with a name that the two
// would cover each other.
export function tagged(points: MapPoint[]): Set<string> {
  const kept: MapPoint[] = []
  for (const p of [...points].sort((a, b) => b.weight - a.weight))
    if (p.tag && kept.every((k) => Math.abs(k.u - p.u) > TAG_U || Math.abs(k.v - p.v) > TAG_V))
      kept.push(p)
  return new Set(kept.map((p) => p.id))
}

const MAP_PX = 600 // the usual width of a map on the page
const TAG_CHAR = 0.0055 // half a letter of a mark's name
const TAG_H = 0.013

// The room the marks and their names take, for the place names to keep clear of.
export const takenBy = (points: MapPoint[], top: number, names: Set<string>): Taken[] =>
  points.flatMap((p) => {
    const r = markSize(!!(p.ability || p.agent || p.weapon), Math.sqrt(p.weight / top)) / 2 / MAP_PX
    const mark = { u: p.u, v: p.v, w: r, h: r }
    return p.tag && names.has(p.id)
      ? [mark, { u: p.u, v: p.v + r + TAG_H, w: p.tag.length * TAG_CHAR, h: TAG_H }]
      : [mark]
  })

export function nextIndex(key: string, at: number, count: number): number | undefined {
  const target = (() => {
    switch (key) {
      case 'ArrowRight':
      case 'ArrowDown':
        return at + 1
      case 'ArrowLeft':
      case 'ArrowUp':
        return at - 1
      case 'Home':
        return 0
      case 'End':
        return count - 1
      default:
        return undefined
    }
  })()
  return target !== undefined && target !== at && target >= 0 && target < count ? target : undefined
}
