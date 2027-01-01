export const FINE = 3
export const CELL = 3

export type Fills = Record<string, string>
type Part = { ink: string; d: string }

export const SNOW: Fills = {
  c: 'var(--snow-cap)',
  w: 'var(--snow-body)',
  s: 'var(--snow-shade)',
  k: 'var(--snow-ink)',
  n: 'var(--snow-coat)',
  o: 'var(--snow-beak)',
  t: 'var(--snow-twig)',
  y: 'var(--snow-star)',
  g: 'var(--snow-pine)',
  d: 'var(--snow-pine-dark)',
  a: 'var(--brand)',
}

export type Look = 'left' | 'ahead' | 'right'

const FACE: Record<Look, string[]> = {
  left: ['.wkkwwkkwwww.', '.wkkwwkkwwws.', '.wwwwoowwwws.', '.wwwwwwwwwss.'],
  ahead: ['.wwwkkwwkkww.', '.wwwkkwwkkws.', '.wwwwwoowwws.', '.wwwwwwwwwss.'],
  right: ['.wwwwwkkwwkk.', '.wwwwwkkwwkk.', '.wwwwwwwoows.', '.wwwwwwwwwss.'],
}

export const snowman = (look: Look) => [
  '...wwwwwww...',
  '..wwwwwwwww..',
  '.wwwwwwwwwww.',
  '.wwwwwwwwwww.',
  ...FACE[look],
  '..aaaaaaaaa..',
  't.wwwwwwaas.t',
  '.twwwkwwwaat.',
  '.wwwwwwwwaas.',
  '.wwwwkwwwwss.',
  '.wwwwwwwwwss.',
  '..wwwwwwsss..',
]

export const PENGUIN = [
  '....nnnnn....',
  '...snnnnnnn..',
  '..snnnnnnnnn.',
  '..nwwwnwwwn..',
  '..nwkwwwkwn..',
  '..nwkwowkwn..',
  '..nwwwowwwn..',
  '..aaaaaaaaa..',
  '.snwwwwwaannn',
  'snwwwwwwwwnnn',
  'n.wwwwwwwws.n',
  '..nwwwwwwsn..',
  '..nnwwwwsnn..',
  '...ooo.ooo...',
]

export const HANDS_UP = [
  'n...nnnnn...n',
  'nn.snnnnnn.nn',
  '.nsnnnnnnnnn.',
  ...PENGUIN.slice(3, 8),
  '..nwwwwwaan..',
  '..nwwwwwwwn..',
  '..nwwwwwwsn..',
  ...PENGUIN.slice(11),
]

export const CHICK = [
  '..snnnn..',
  '.snnnnnn.',
  '.nwwnwwn.',
  '.nkwowkn.',
  '.nwwwwwn.',
  'snaaaaann',
  '.nwwwwwn.',
  '..oo.oo..',
]

export const SLIDING = [
  '............nnnn..',
  '...........nnnnnn.',
  '....nnnnnnnnnwknn.',
  'o.nnnssssnnnaawwoo',
  'oonnnnnnnnnwaawww.',
  '..nnwwwwwwwwaawn..',
  '....wwwwwwwwwa....',
]

export const HEAD_ROWS = 8

export const STAR = ['..y..', 'yywyy', '.yyy.', '.y.y.']

export const PINE = [
  '......w......',
  '.....wws.....',
  '....wwgss....',
  '...wggggds...',
  '.....ddd.....',
  '....wwgdd....',
  '...wwggdds...',
  '..wggggdddd..',
  '....ddddd....',
  '...wwggddd...',
  '..wwgggdddd..',
  '.wggggggdddd.',
  'wwggggggddddd',
  '.....ttt.....',
  '.....ttt.....',
]

export const bare = (rows: string[]) => rows.map((r) => r.replace(/w/g, 'g').replace(/s/g, 'd'))

export function parts(rows: readonly string[]): Part[] {
  const found = new Map<string, string>()
  rows.forEach((row, y) =>
    [...row].forEach((ink, x) => {
      if (ink !== '.') found.set(ink, `${found.get(ink) ?? ''}M${x} ${y}h1v1h-1z`)
    }),
  )
  return [...found].map(([ink, d]) => ({ ink, d }))
}
