export const EDGE = 12
const GAP = 8
const ASIDE = 14
const LONG = 120
const REACH = 60

export const Side = { above: 'above', below: 'below' } as const
export type Side = (typeof Side)[keyof typeof Side]

export type Point = { x: number; y: number }
type Box = { left: number; top: number; right: number; bottom: number }
type Size = { width: number; height: number }

type Placing = {
  target: Box
  focus?: Box
  bubble: Size
  view: Size
  point?: Point
  beside?: boolean
}

const clamp = (x: number, from: number, to: number) => Math.max(from, Math.min(to, x))

function near(from: number, to: number, at?: number) {
  if (at === undefined || to - from <= LONG) return [from, to] as const
  return [Math.max(from, at - REACH), Math.min(to, at + REACH)] as const
}

function topOf({ target, bubble, view, point }: Placing) {
  const [from, to] = near(target.top, target.bottom, point?.y)
  const above = from - GAP - EDGE
  const under = view.height - to - GAP - EDGE
  const below = bubble.height > above && (bubble.height <= under || under > above)
  const top = below ? to + GAP : from - GAP - bubble.height
  return {
    top: clamp(top, EDGE, view.height - EDGE - bubble.height),
    side: below ? Side.below : Side.above,
  }
}

const hides = (target: Box, bubble: Size, top: number) =>
  top < target.bottom && target.top < top + bubble.height

function leftOf({ target, bubble, view, point, beside }: Placing, top: number) {
  const most = view.width - EDGE - bubble.width
  if (point && beside) {
    const covers = top < point.y && point.y < top + bubble.height
    const aside = covers ? ASIDE : -ASIDE
    const right = point.x + aside
    return clamp(right <= most ? right : point.x - aside - bubble.width, EDGE, most)
  }
  const after = target.right + GAP
  const free = after <= most ? after : target.left - GAP - bubble.width
  if (!point && free >= EDGE && hides(target, bubble, top)) return free
  const [from, to] = near(target.left, target.right, point?.x)
  return clamp((from + to - bubble.width) / 2, EDGE, most)
}

export function placeTip({ focus, ...placing }: Placing) {
  const { top, side } = topOf(placing)
  if (focus && hides(placing.target, placing.bubble, top))
    return placeTip({ ...placing, target: focus })
  return { left: leftOf(placing, top), top, side }
}

const MAP_EDGE = 4
const MARK = 24

export function placeOnMap({ x, y }: Point, bubble: Size, map: Size) {
  const [right, left] = [x + ASIDE, x - ASIDE - bubble.width]
  const farthest = map.width - MAP_EDGE - bubble.width
  const lowest = map.height - MAP_EDGE - bubble.height
  const beside = right <= farthest || left >= MAP_EDGE
  const above = y - MARK - bubble.height
  const clear = above >= MAP_EDGE ? above : y + MARK
  return {
    left: clamp(right <= farthest ? right : left, MAP_EDGE, farthest),
    top: clamp(beside ? y - bubble.height / 2 : clear, MAP_EDGE, lowest),
  }
}
