import type { Look } from './winter-art'

/** Cells on the snowman's own grid, drawn over him or, when `behind`, behind his back: `a` coat, `b` its shade, `c` trim, `h` hair. */
type Piece = {
  x: number
  y: number
  rows: readonly string[]
  behind?: true
  /** moves with his eyes */
  turns?: true
  /** he shows no nose under it */
  covers?: true
}

const over = (y: number, ...rows: string[]): Piece => ({ x: 0, y, rows })
const eyes = (y: number, ...rows: string[]): Piece => ({ ...over(y, ...rows), turns: true })
const cover = (y: number, ...rows: string[]): Piece => ({ ...over(y, ...rows), covers: true })
const behind = (x: number, y: number, ...rows: string[]): Piece => ({ x, y, rows, behind: true })

/** Drawn for his left arm, the other side is its mirror. */
const both = (y: number, ...rows: string[]): Piece =>
  behind(5 - rows[0].length, y, ...rows.map((r) => `${[...r].reverse().join('')}.${r}`))

/** What a character is known by, besides the hat and the coat. */
export const FEATURES = {
  glow: eyes(1, '...c.c'),
  odd: eyes(1, '.....c'),
  slits: over(1, '..kckckck..', '..kckckck..'),
  patch: eyes(0, '..kkk.', '....kk'),
  glasses: eyes(1, '..b.b.b', '..bbbbb'),
  shades: eyes(1, '..kkkkk', '..kk.kk'),
  gem: eyes(0, '....c'),
  band: over(1, '...aaaaaa.', '........aa', '.........a'),
  visor: over(1, '...ccwcc...'),
  mask: cover(2, '...aaaaa...', '...aabbb...'),
  filters: cover(2, '...kkkkk...', '..cckkkcc..', '..cc...cc..'),
  plate: cover(0, '...aaaaa...', '...ckcka...', '...aaaab...', '...abbbb...'),
  teeth: cover(2, '...kkkkk...', '...wkwkw...'),
  beard: over(2, '...h...h...', '...hhhhh...', '...hhhhh...', '....hhh....'),
  tache: over(3, '..hhhhhhh..', '.hh.....hh.'),
  paint: over(2, '...c...c...', '...c...c...'),
  beak: eyes(2, '..cccc', '..c...'),
  belly: over(5, '....ccc....', '....ccc....'),
  cape: behind(
    -1,
    4,
    '...aaaaaaa...',
    '..aaaaaaaab..',
    '..aaaaaaaab..',
    '.aaaaaaaaabb.',
    '.aaaaaaaaabb.',
    'aaaaaaaaaaabb',
    'aaaaaaaaaaabb',
  ),
  mane: behind(
    1,
    1,
    'hhhhhhhhh',
    'hhhhhhhhh',
    'hhhhhhhhh',
    'hhhhhhhhh',
    'hh.....hh',
    'hh.....hh',
    'h.......h',
  ),
  wings: both(
    0,
    '.......cc',
    '.....cccc',
    '...cccccc',
    '..ccccwcc',
    '..cccwcc.',
    '...cwcc..',
    '...cc....',
  ),
  bat: both(-1, '.....a...', '....aab..', '...aaabb.', '..aaaaabb', '..aabab.b', '..ab.b...'),
  tail: behind(8, 4, '....hh', '.....h', '.....h', '....hh', '...hh.', '.hhh..', 'hh....'),
  fan: both(
    0,
    '......c..',
    '.....hh.c',
    '...c.hhhh',
    '..hhhhh.c',
    '..hhhhhhh',
    '...hhhhc.',
    '...hhhh..',
  ),
  spikes: both(
    2,
    '...c.....',
    '..aac....',
    '...aaac..',
    '..aaab...',
    '...aaaac.',
    '..aaab...',
    '...aaac..',
  ),
  legs: both(
    1,
    '....aaa..',
    '...a...a.',
    '..a.....a',
    '...aaa..c',
    '..a...a..',
    '......a..',
    '......c..',
  ),
  disc: behind(
    -1,
    -3,
    '....ccccc....',
    '..cc.....cc..',
    '.c.........c.',
    '.c.........c.',
    'c...........c',
    'c...........c',
    'c...........c',
    '.c.........c.',
    '.c.........c.',
    '..cc.....cc..',
  ),
  pack: behind(8, 1, '..c.', '..k.', 'aaa.', 'aaab', 'accb', 'aaab', 'aaab', 'bbbb'),
  quiver: behind(8, -1, 'c.c.', 'cc.c', '.t.t', 'aaa.', 'aab.', 'aab.', 'aab.'),
  hilt: behind(7, -2, '....c', '...t.', '.ct..', '..c..', '.w.c.', 'w....'),
  orbs: both(
    -1,
    '.....cc..',
    '.....cc..',
    '.........',
    '......cc.',
    '......cc.',
    '.........',
    '....cc...',
    '....cc...',
  ),
  leaves: both(
    2,
    '....g....',
    '..gggg...',
    '.....gg..',
    '...ggg.g.',
    '..g..gg..',
    '...gg....',
    '....ggg..',
  ),
  aura: both(
    -1,
    '....c....',
    '.........',
    '...c..c..',
    '....c....',
    '....cc...',
    '...c.c.c.',
    '...ccc...',
    '....cc.c.',
    '...ccc...',
    '...cc....',
  ),
} as const satisfies Record<string, Piece>

export type Feature = keyof typeof FEATURES

const TURN: Record<Look, number> = { left: -1, ahead: 0, right: 2 }

/** The piece as it sits when he looks that way. */
export const feature = (name: Feature, look: Look): Piece => {
  const piece: Piece = FEATURES[name]
  return piece.turns ? { ...piece, x: piece.x + TURN[look] } : piece
}
