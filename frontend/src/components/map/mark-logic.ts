import type { Side } from '@/api/generated'
import { shareText } from '@/lib/stats/shapes'
import { sideTone, sideWord } from '@/lib/text/format'
import type { Taken } from '@/lib/game/callouts'
import { hasWeaponImage } from '@/lib/game/val-assets'
import type { MapPoint } from './use-map-view'

export const sideColour = (s?: Side) => `var(--${sideTone(s)})`

export const markLabel = (p: MapPoint, unit: string) =>
  `${p.label}${p.side ? `, ${sideWord(p.side)}` : ''}${p.rate ? `, ${shareText(p.rate, unit)}` : ''}${p.tag && p.tag !== p.label ? `, ${p.tag}` : ''}`

// `k`: share of the biggest mark
const markSize = (icon: boolean, k: number) => Math.round(icon ? 22 + 12 * k : 10 + 16 * k)

type Size = { w: number; h: number }
type Box = Size & { x: number; y: number }

export function markBox(p: MapPoint, top: number): Size {
  const gun = !!p.weapon && hasWeaponImage(p.weapon)
  const h = markSize(!!(p.ability || p.agent || gun), Math.sqrt(p.weight / top))
  return { w: gun && !p.agent && !p.ability ? h * 1.7 : h, h }
}

const GAP = 5
const STEP = 3
const STEPS = 60
const NAME = { h: 16, below: 2, letter: 7.8, pad: 8 }

const line = Array.from({ length: 2 * STEPS + 1 }, (_, i) => (i - STEPS) * STEP)
const NEAREST = line
  .flatMap((x) => line.map((y) => ({ x, y })))
  .sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))

const apart = (a: Box, b: Box, gap = 0) =>
  Math.abs(a.x - b.x) >= (a.w + b.w) / 2 + gap || Math.abs(a.y - b.y) >= (a.h + b.h) / 2 + gap

const inside = (at: number, size: number, width: number) =>
  Math.min(Math.max(at, size / 2), width - size / 2)

export function spread(spots: (Size & { u: number; v: number })[], width: number) {
  const boxes: Box[] = []
  for (const { u, v, w, h } of spots) {
    const at = (by: { x: number; y: number }) => ({
      w,
      h,
      x: inside(u * width + by.x, w, width),
      y: inside(v * width + by.y, h, width),
    })
    const free = NEAREST.find((by) => {
      const box = at(by)
      return boxes.every((b) => apart(box, b, GAP))
    })
    boxes.push(at(free ?? { x: 0, y: 0 }))
  }
  return boxes
}

export function layOut(points: MapPoint[], top: number, width: number) {
  const boxes = spread(
    points.map((p) => ({ u: p.u, v: p.v, ...markBox(p, top) })),
    width,
  )
  const names = new Map<string, Box>()
  for (const [i, p] of points.entries()) {
    if (!p.tag) continue
    const mark = boxes[i]
    const name = {
      x: mark.x,
      y: mark.y + (mark.h + NAME.h) / 2 + NAME.below,
      w: p.tag.length * NAME.letter + NAME.pad,
      h: NAME.h,
    }
    const others = [...boxes.filter((b) => b !== mark), ...names.values()]
    if (
      inside(name.x, name.w, width) === name.x &&
      inside(name.y, name.h, width) === name.y &&
      others.every((b) => apart(name, b))
    )
      names.set(p.id, name)
  }
  return {
    marks: points.map((p, i) => ({ ...p, u: boxes[i].x / width, v: boxes[i].y / width })),
    names,
    taken: [...boxes, ...names.values()].map((b): Taken => ({
      u: b.x / width,
      v: b.y / width,
      w: b.w / 2 / width,
      h: b.h / 2 / width,
    })),
  }
}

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
