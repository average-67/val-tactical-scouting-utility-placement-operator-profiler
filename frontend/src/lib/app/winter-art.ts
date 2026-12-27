/** The winter drawings as pixels: a cell is "x,y" with its ink. The card's top edge is row EDGE. */
export const CELL = 3
export const COLS = 150
export const ROWS = 18
const EDGE = 8

type Ink = 'cap' | 'shade' | 'line' | 'ink' | 'twig' | 'nose' | 'scarf'
type Cells = Map<string, Ink>
export type Part = { ink: Ink; d: string }

const SNOWMAN = [
  '...wwwww...',
  '...kwkws...',
  '...wwooo...',
  '...wwwss...',
  '...bbbbb...',
  'a.wwbwwws.a',
  '.awwbwwwsa.',
  '..wwwwwws..',
  '.wwwwkwwws.',
  '.wwwwwwwss.',
  '..wwwwwss..',
]
const INKS: Record<string, Ink> = {
  w: 'cap',
  s: 'shade',
  k: 'ink',
  o: 'nose',
  a: 'twig',
  b: 'scarf',
}

const outlined = (cells: Cells): Cells => {
  const out = new Map(cells)
  for (const [at, ink] of cells) {
    if (ink !== 'cap') continue
    const [x, y] = at.split(',').map(Number)
    for (const near of [`${x - 1},${y}`, `${x + 1},${y}`, `${x},${y - 1}`, `${x},${y + 1}`])
      if (!out.has(near)) out.set(near, 'line')
  }
  return out
}

const parts = (cells: Cells): Part[] =>
  [...new Set(cells.values())].map((ink) => ({
    ink,
    d: [...cells]
      .filter(([, i]) => i === ink)
      .map(([at]) => `M${at.replace(',', ' ')}h1v1h-1z`)
      .join(''),
  }))

/** One drift over the card's edge: deepest at `peak`, thinner to both sides, and gone at the first gap. */
const drift = (peak: number, reach: number, deep: number, seed: number): Cells => {
  const cells: Cells = new Map()
  for (let x = 0; x < COLS; x++) {
    const bump = Math.sin(x / 6.1 + seed) * 0.55 + Math.sin(x / 2.7 + seed * 2) * 0.25
    const depth = deep * Math.exp(-(((x - peak) / reach) ** 2)) + bump
    if (depth < 0.6) {
      if (x > peak) break
      continue
    }
    const up = Math.min(Math.round(depth * 0.8), x + 1)
    const down = Math.round(depth * 0.55 + Math.sin(x / 3.4 + seed * 3) * 0.6)
    for (let y = EDGE - up; y <= EDGE + down; y++)
      cells.set(`${x},${y}`, y === EDGE + down && down > 0 ? 'shade' : 'cap')
  }
  return cells
}

const mirrored = (cells: Cells): Cells =>
  new Map(
    [...cells].map(([at, ink]) => {
      const [x, y] = at.split(',').map(Number)
      return [`${COLS - 1 - x},${y}`, ink]
    }),
  )

const snowman = (left: number, top: number): Cells =>
  new Map(
    SNOWMAN.flatMap((row, y) =>
      [...row].flatMap((c, x) => (c === '.' ? [] : [[`${left + x},${top + y}`, INKS[c]] as const])),
    ),
  )

export const LEFT = parts(outlined(drift(5, 52, 3.1, 1)))
export const RIGHT = parts(outlined(mirrored(drift(17, 40, 3.2, 4))))
export const SNOWMAN_PARTS = parts(outlined(snowman(COLS - 24, 1)))
