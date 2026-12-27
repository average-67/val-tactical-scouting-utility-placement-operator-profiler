/** The winter drawings: one letter is one pixel cell. */
export const CELL = 3
export const MAN_CELL = 4 // he is nearer than the trees

export const LINE = '-'

export type Fills = Record<string, string>
export type Part = { ink: string; d: string }

export const SNOW: Fills = {
  w: 'var(--snow-cap)',
  s: 'var(--snow-shade)',
  k: 'var(--snow-ink)',
  o: 'var(--snow-nose)',
  t: 'var(--snow-twig)',
  b: 'var(--snow-scarf)',
  g: 'var(--snow-pine)',
  d: 'var(--snow-pine-dark)',
  [LINE]: 'var(--snow-line)',
}

export type Look = 'left' | 'ahead' | 'right'

const FACE: Record<Look, string[]> = {
  left: ['..kwkwws...', '.ooowwss...'],
  ahead: ['...kwkws...', '...wooss...'],
  right: ['...wwkwk...', '...wwwooo..'],
}

/** His nose is under a mask: no part of it beside the head, snow where the head is. */
const noNose = (row: string) =>
  [...row].map((c, x) => (c !== 'o' ? c : x > 2 && x < 8 ? 'w' : '.')).join('')

/** Under a coat (`a`, its shade `e`, a belt and scarf in `b`) he is the same snowman. */
export const snowman = (look: Look, masked = false) => [
  '...wwwww...',
  ...(masked ? FACE[look].map(noNose) : FACE[look]),
  '...wwwss...',
  '...bbbbb...',
  't.aabaaae.t',
  '.taabaaaet.',
  '..bbbbbbb..',
  '.wwwwkwwws.',
  '.wwwwwwwss.',
  '..wwwwwss..',
]

export const PINE = [
  '......w......',
  '.....wgs.....',
  '.....ggd.....',
  '....wwggd....',
  '....ggggd....',
  '...wgggddd...',
  '..wwwggggdd..',
  '....gggdd....',
  '...wwggggd...',
  '..wgggggddd..',
  '.wwwwgggggdd.',
  '...ggggddd...',
  '..wwgggggdd..',
  '.wggggggdddd.',
  'wwwwgggggwwdd',
  '......t......',
  '......t......',
]

export const YOUNG_PINE = [
  '....w....',
  '...wgd...',
  '...ggd...',
  '..wwggd..',
  '..ggggd..',
  '.wwgggdd.',
  '...ggd...',
  '..wgggd..',
  '.wwggggd.',
  'wwwgggddd',
  '....t....',
]

/** A tree whose snow has fallen off. */
export const bare = (rows: string[]) => rows.map((r) => r.replace(/w/g, 'g').replace(/s/g, 'd'))

const NEAR = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
]

/** One path per letter, with a line around the snow so that white shows on white. */
export function parts(rows: readonly string[]): Part[] {
  const found = new Map<string, string>()
  const add = (ink: string, x: number, y: number) =>
    found.set(ink, `${found.get(ink) ?? ''}M${x} ${y}h1v1h-1z`)
  const at = (x: number, y: number) => rows[y]?.[x] ?? '.'
  for (let y = -1; y <= rows.length; y++)
    for (let x = -1; x <= rows[0].length; x++) {
      const c = at(x, y)
      if (c !== '.') add(c, x, y)
      else if (NEAR.some(([dx, dy]) => at(x + dx, y + dy) === 'w')) add(LINE, x, y)
    }
  return [...found].map(([ink, d]) => ({ ink, d }))
}
