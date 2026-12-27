/** A drift as columns of pixel cells: `up` over the edge, `down` below it. `gone` counts what was brushed off. */
export type Column = { up: number; down: number; gone: number }
export type Shape = { peak: number; reach: number; deep: number; seed: number }

const NONE: Column = { up: 0, down: -1, gone: 0 }

/** Snow on a corner: deepest at `peak`, thinner to both sides, and gone at the first gap. */
export function drift(cols: number, { peak, reach, deep, seed }: Shape): Column[] {
  let over = false
  return Array.from({ length: cols }, (_, x) => {
    const bump = Math.sin(x / 6.1 + seed) * 0.55 + Math.sin(x / 2.7 + seed * 2) * 0.25
    const depth = deep * Math.exp(-(((x - peak) / reach) ** 2)) + bump
    over ||= x > peak && depth < 0.6
    if (over || depth < 0.6) return { ...NONE }
    return {
      up: Math.min(Math.round(depth * 0.8), x + 1),
      down: Math.max(0, Math.round(depth * 0.55 + Math.sin(x / 3.4 + seed * 3) * 0.6)),
      gone: 0,
    }
  })
}

/** Snow on the ground, from one side to the other. */
export const ground = (cols: number, seed: number): Column[] =>
  Array.from({ length: cols }, (_, x) => ({
    up: Math.round(3 + Math.sin(x / 13 + seed) * 1.4 + Math.sin(x / 5.1 + seed * 2) * 0.7),
    down: 0,
    gone: 0,
  }))

export const left = (c: Column) => c.up + 1 + c.down - c.gone

/** Take `layers` off around a column, less at the sides; the columns that lost snow. */
export function brush(pile: Column[], at: number, radius: number, layers: number): number[] {
  const hit: number[] = []
  for (let x = Math.max(0, at - radius); x <= Math.min(pile.length - 1, at + radius); x++) {
    const take = Math.min(left(pile[x]), Math.ceil(layers * (1 - Math.abs(x - at) / (radius + 1))))
    if (take <= 0) continue
    pile[x].gone += take
    hit.push(x)
  }
  return hit
}

/** Columns that miss snow no flake is on its way to; a deep gap is there once for each layer. */
export const gaps = (pile: Column[], coming: number[]): number[] =>
  pile.flatMap((c, x) => Array.from({ length: Math.max(0, c.gone - (coming[x] ?? 0)) }, () => x))
