export const EDGE = 12
const GAP = 8
const ASIDE = 14
const TALL = 120
const REACH = 60

export const Side = { above: 'above', below: 'below' } as const
export type Side = (typeof Side)[keyof typeof Side]

export type Point = { x: number; y: number }
type Box = { left: number; top: number; right: number; bottom: number }
type Size = { width: number; height: number }

type Placing = {
  target: Box
  bubble: Size
  view: Size
  /** where the mouse is; without it the bubble is centred */
  point?: Point
  /** a card stands beside the pointer, a label over its target */
  beside?: boolean
}

const clamp = (x: number, from: number, to: number) => Math.max(from, Math.min(to, x))

function topOf({ target, bubble, view, point }: Placing) {
  const tall = point && target.bottom - target.top > TALL
  const from = tall ? Math.max(target.top, point.y - REACH) : target.top
  const to = tall ? Math.min(target.bottom, point.y + REACH) : target.bottom
  const above = from - GAP - EDGE
  const under = view.height - to - GAP - EDGE
  const below = bubble.height > above && (bubble.height <= under || under > above)
  const top = below ? to + GAP : from - GAP - bubble.height
  return {
    top: clamp(top, EDGE, view.height - EDGE - bubble.height),
    side: below ? Side.below : Side.above,
  }
}

function leftOf({ target, bubble, view, point, beside }: Placing) {
  const most = view.width - EDGE - bubble.width
  if (!point || !beside) return clamp((target.left + target.right - bubble.width) / 2, EDGE, most)
  const right = point.x + ASIDE
  return clamp(right <= most ? right : point.x - ASIDE - bubble.width, EDGE, most)
}

export const placeTip = (placing: Placing) => ({ left: leftOf(placing), ...topOf(placing) })
