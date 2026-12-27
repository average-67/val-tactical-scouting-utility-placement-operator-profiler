/** A drift as columns of pixel cells: it can hold `up` over the edge, one on it and `down` below it. `gone` is what it misses. */
export type Column = { up: number; down: number; gone: number }
export type Shape = { peak: number; reach: number; deep: number; seed: number }

const NONE: Column = { up: 0, down: -1, gone: 0 }

/** Snow on a corner: deepest at `peak`, thinner to both sides, and gone at the first gap. */
export function drift(cols: number, { peak, reach, deep, seed }: Shape): Column[] {
  let over = false
  return Array.from({ length: cols }, (_, x) => {
    const bump = Math.sin(x / 9 + seed) * 0.5 + Math.sin(x / 4.1 + seed * 2) * 0.2
    const depth = deep * Math.exp(-(((x - peak) / reach) ** 2)) + bump
    over ||= x > peak && depth < 0.6
    if (over || depth < 0.6) return { ...NONE }
    return {
      up: Math.min(Math.round(depth * 0.8), x + 1),
      down: Math.max(0, Math.round(depth * 0.35 + Math.sin(x / 5 + seed * 3) * 0.5)),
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

export const room = (c: Column) => c.up + 1 + c.down
export const left = (c: Column) => room(c) - c.gone

/** How far `have` cells of snow reach over and under the edge; the first cell lies on it. */
export function reach(c: Column, have: number) {
  const under = Math.round((c.down * have) / Math.max(1, room(c)))
  return { over: have - 1 - under, under }
}

/** Take away the same share of every column, a little uneven, as after the first snow. */
export function thin(pile: Column[], share: number) {
  pile.forEach((c, x) => {
    const part = share + Math.sin(x / 4.3) * 0.08
    c.gone = Math.max(0, Math.min(room(c), Math.round(room(c) * part)))
  })
}

export const missing = (pile: Column[]) => {
  const all = pile.reduce((n, c) => n + room(c), 0)
  return all ? pile.reduce((n, c) => n + c.gone, 0) / all : 0
}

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

/** A flake landed on column `at`: its snow slides to where most is missing close by. */
export function settle(pile: Column[], at: number, grains: number, radius: number) {
  for (let i = 0; i < grains; i++) {
    let best: Column | undefined
    for (let x = Math.max(0, at - radius); x <= Math.min(pile.length - 1, at + radius); x++) {
      const c = pile[x]
      if (c.gone > 0 && (!best || c.gone / room(c) > best.gone / room(best))) best = c
    }
    if (!best) return
    best.gone--
  }
}
