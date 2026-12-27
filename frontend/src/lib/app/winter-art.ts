/** The winter drawings: one letter is one pixel cell. */
export const CELL = 3

type Ink = 'cap' | 'shade' | 'line' | 'ink' | 'twig' | 'nose' | 'scarf' | 'pine' | 'pine-dark'
export type Part = { ink: Ink; d: string }

const INKS: Record<string, Ink> = {
  w: 'cap',
  s: 'shade',
  k: 'ink',
  o: 'nose',
  t: 'twig',
  b: 'scarf',
  g: 'pine',
  d: 'pine-dark',
}

export type Look = 'left' | 'ahead' | 'right'

const FACE: Record<Look, string[]> = {
  left: ['..kwkwws...', '.ooowwss...'],
  ahead: ['...kwkws...', '...wooss...'],
  right: ['...wwkwk...', '...wwwooo..'],
}

export const snowman = (look: Look) => [
  '...wwwww...',
  ...FACE[look],
  '...wwwss...',
  '...bbbbb...',
  't.wwbwwws.t',
  '.twwbwwwst.',
  '..wwwwwws..',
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

/** One path per ink, with a line around the snow so that white shows on white. */
export function parts(rows: string[]): Part[] {
  const found = new Map<Ink, string>()
  const add = (ink: Ink, x: number, y: number) =>
    found.set(ink, `${found.get(ink) ?? ''}M${x} ${y}h1v1h-1z`)
  const at = (x: number, y: number) => rows[y]?.[x] ?? '.'
  for (let y = -1; y <= rows.length; y++)
    for (let x = -1; x <= rows[0].length; x++) {
      const c = at(x, y)
      if (c !== '.') add(INKS[c], x, y)
      else if (NEAR.some(([dx, dy]) => at(x + dx, y + dy) === 'w')) add('line', x, y)
    }
  return [...found].map(([ink, d]) => ({ ink, d }))
}
