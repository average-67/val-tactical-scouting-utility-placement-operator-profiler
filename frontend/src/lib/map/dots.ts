export type HeatPoint = { u: number; v: number; w: number }
export type Dot = { u: number; v: number; t: number; level: number }

export const ACROSS = 64
export const LEVELS = 6

const SMALL = 0.4
const LARGE = 0.9
const RADIUS = 0.06
const LEAST = 0.06
const DITHER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => n / 16)

export const sizeOf = (level: number) => SMALL + ((LARGE - SMALL) * (level - 1)) / (LEVELS - 1)

const levelOf = (t: number, column: number, row: number) =>
  Math.min(
    LEVELS,
    Math.floor(
      (LEVELS * (Math.abs(t) - LEAST)) / (1 - LEAST) + DITHER[4 * (row % 4) + (column % 4)]!,
    ),
  )

const middle = (i: number) => (i + 0.5) / ACROSS
const within = (i: number) => Math.min(ACROSS - 1, Math.max(0, i))

export function dotField(points: HeatPoint[]): Dot[] {
  const heat = new Float64Array(ACROSS ** 2)
  for (const p of points) {
    const [left, right, top, bottom] = [p.u - RADIUS, p.u + RADIUS, p.v - RADIUS, p.v + RADIUS].map(
      (at) => within(Math.floor(at * ACROSS)),
    ) as [number, number, number, number]
    for (let row = top; row <= bottom; row++)
      for (let column = left; column <= right; column++) {
        const d = ((p.u - middle(column)) ** 2 + (p.v - middle(row)) ** 2) / RADIUS ** 2
        if (d < 1) heat[row * ACROSS + column]! += p.w * (1 - d) ** 2
      }
  }
  const most = heat.reduce((a, t) => Math.max(a, Math.abs(t)), 0)
  return [...heat].flatMap((sum, i) => {
    const [column, row] = [i % ACROSS, Math.floor(i / ACROSS)]
    const t = most ? sum / most : 0
    const level = levelOf(t, column, row)
    return level > 0 ? [{ u: middle(column), v: middle(row), t, level }] : []
  })
}
