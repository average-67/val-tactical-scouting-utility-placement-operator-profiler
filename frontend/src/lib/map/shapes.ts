export type ShapeKind = 'smoke' | 'wall' | 'trap' | 'alarm' | 'flash' | 'recon'
export type Form = 'circle' | 'line' | 'marker' | 'burst' | 'ring'

// Standard size per kind, in fractions of the minimap width: not measured per ability.
export const SHAPES: Record<ShapeKind, { form: Form; size: number }> = {
  smoke: { form: 'circle', size: 0.035 },
  wall: { form: 'line', size: 0.09 },
  trap: { form: 'marker', size: 0.012 },
  alarm: { form: 'marker', size: 0.012 },
  flash: { form: 'burst', size: 0.025 },
  recon: { form: 'ring', size: 0.045 },
}

export const ARROW_LENGTH = 0.05

export type LayerCell = { u: number; v: number; count: number; total?: number }

const unit = (du: number, dv: number): [number, number] => {
  const len = Math.hypot(du, dv)
  return len === 0 ? [0, 0] : [du / len, dv / len]
}

export function arrowEnd(u: number, v: number, du: number, dv: number, length = ARROW_LENGTH) {
  const [x, y] = unit(du, dv)
  return { u: u + x * length, v: v + y * length }
}

// A wall is drawn across the cast direction when there is one, else level.
export function wallEnds(u: number, v: number, du = 1, dv = 0, size = SHAPES.wall.size) {
  const [x, y] = unit(du, dv)
  const [px, py] = x === 0 && y === 0 ? [1, 0] : [-y, x]
  return [
    { u: u - (px * size) / 2, v: v - (py * size) / 2 },
    { u: u + (px * size) / 2, v: v + (py * size) / 2 },
  ]
}

export const cellKey = (c: { u: number; v: number }) => `${c.u},${c.v}`

export type DiffCell = LayerCell & { them: number; us: number; side: 'them' | 'us' }

// Per cell: share of their rounds minus share of ours; the larger share names the colour.
export function differenceCells(
  them: LayerCell[],
  themTotal: number,
  us: LayerCell[],
  usTotal: number,
): DiffCell[] {
  const map = new Map<string, DiffCell & { t: number; o: number }>()
  const add = (cs: LayerCell[], k: 't' | 'o') => {
    for (const c of cs) {
      const row = map.get(cellKey(c)) ?? {
        u: c.u,
        v: c.v,
        count: 0,
        them: 0,
        us: 0,
        side: 'them',
        t: 0,
        o: 0,
      }
      row[k] += c.count
      map.set(cellKey(c), row)
    }
  }
  add(them, 't')
  add(us, 'o')
  return [...map.values()]
    .map(({ t, o, ...r }) => {
      const gap = (themTotal ? t / themTotal : 0) - (usTotal ? o / usTotal : 0)
      return {
        ...r,
        them: t,
        us: o,
        count: Math.abs(gap),
        side: gap >= 0 ? 'them' : 'us',
      } as DiffCell
    })
    .filter((c) => c.count > 0)
}

export const topCells = <T extends { count: number }>(cells: T[], k = 5) =>
  [...cells].sort((a, b) => b.count - a.count).slice(0, k)

export const roundsText = (x: number, n: number, unit = 'rounds') => `${x} of ${n} ${unit}`
