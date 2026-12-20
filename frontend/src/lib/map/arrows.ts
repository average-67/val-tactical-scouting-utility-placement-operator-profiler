export type Pt = { u: number; v: number }

const SIZE = 100 // the svg's viewBox side: positions are fractions of the map image
const HEAD = 2

export type ArrowPath = {
  line: { x1: number; y1: number; x2: number; y2: number }
  head: string
}

// The line stops at the arrow head's base. Undefined when both ends are in the same place.
export function arrowPath(from: Pt, to: Pt, head = HEAD): ArrowPath | undefined {
  const [x1, y1, x2, y2] = [from.u * SIZE, from.v * SIZE, to.u * SIZE, to.v * SIZE]
  const len = Math.hypot(x2 - x1, y2 - y1)
  if (len < 0.5) return undefined
  const ang = Math.atan2(y2 - y1, x2 - x1)
  const h = Math.min(head, len / 2)
  const wing = (k: number) => `${x2 - h * Math.cos(ang + k)},${y2 - h * Math.sin(ang + k)}`
  return {
    line: { x1, y1, x2: x2 - h * 0.8 * Math.cos(ang), y2: y2 - h * 0.8 * Math.sin(ang) },
    head: `${wing(0.45)} ${x2},${y2} ${wing(-0.45)}`,
  }
}

const MIN = 0.35

// Opacity and width follow the share the arrow stands for; an empty total draws the faintest.
export const shareOpacity = (count: number, total: number) =>
  total > 0 ? MIN + (1 - MIN) * Math.min(1, count / total) : MIN

export const shareWidth = (count: number, total: number) =>
  total > 0 ? 0.5 + 1.1 * Math.min(1, count / total) : 0.5
