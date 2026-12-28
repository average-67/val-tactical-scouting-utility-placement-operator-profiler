import type { Look } from './winter-art'

/** Cells on the snowman's own grid, drawn over him or, when `behind`, behind his back: `a` coat, `l` its light, `b` its shade, `c` trim, `h` hair, `j` its shade. */
type Piece = {
  x: number
  y: number
  rows: readonly string[]
  behind?: true
  /** moves with his eyes */
  turns?: true
}

const over = (y: number, ...rows: string[]): Piece => ({ x: 0, y, rows })
const eyes = (y: number, ...rows: string[]): Piece => ({ ...over(y, ...rows), turns: true })
const behind = (x: number, y: number, ...rows: string[]): Piece => ({ x, y, rows, behind: true })

/** Drawn for his left arm, the other side is its mirror. Two cells more than drawn: his body is there. */
const both = (y: number, ...rows: string[]): Piece =>
  behind(4 - rows[0].length, y, ...rows.map((r) => `${[...r].reverse().join('')}.....${r}`))

/** What a character is known by, besides the hat and the coat. */
export const FEATURES = {
  glow: eyes(4, '..ccc...ccc..', '..cvc...cvc..', '..ccc...ccc..'),
  odd: eyes(4, '........ccc..', '........cvc..', '........ccc..'),
  slits: over(4, '.kkkkkkkkkkk.', '.kccckkkccck.', '.kkkkkkkkkkk.'),
  patch: eyes(3, '.kkkkkkkkkkk.', '.......kkkkk.', '.......kkkkk.', '........kkk..'),
  glasses: eyes(
    3,
    '.ccccc.ccccc.',
    '.c...ccc...c.',
    '.c...c.c...c.',
    '.c...c.c...c.',
    '.ccccc.ccccc.',
  ),
  shades: eyes(4, '.kkkkkkkkkkk.', '..kikk.kikk..', '...kk...kk...'),
  gem: eyes(1, '......c......', '.....cvc.....', '......c......'),
  band: over(4, '.laaaaaaaaab.', '.aaaaaaaaaabb', '.aaaaaaaaabbb'),
  visor: over(4, '.kkkkkkkkkkk.', '.kccvcccccck.', '.kkkkkkkkkkk.'),
  mask: over(6, '.laaaaaaaabb.', '..aaaaaaabb..'),
  filters: over(6, '..kkkkkkkkk..', '.cckkkkkkkcc.', '.cc.kkkkk.cc.'),
  plate: over(
    1,
    '..llaaaaabb..',
    '.llaaaaaaabb.',
    '.laaaaaaaabb.',
    '.akkkaaakkkb.',
    '.akckaaakckb.',
    '.aaaaabaaabb.',
    '..aaababbbb..',
  ),
  teeth: over(7, '..kvkvkvkvk..'),
  beard: over(
    6,
    '.hh.......hh.',
    '.hhhhhkhhhhh.',
    '..hhhhhhhhh..',
    '...hhhhhhh...',
    '.....hhh.....',
  ),
  tache: over(7, '..hhhh.hhhh..', '.hh.......hh.'),
  paint: over(6, '.cc.......cc.', '..cc.....cc..'),
  beak: eyes(6, '....cccc.....', '.....cc......'),
  belly: over(10, '.....ccc.....', '.....ccc.....'),
  cape: behind(
    -1,
    8,
    '....aaaaaaa....',
    '...laaaaaaab...',
    '..laaaaaaaabb..',
    '..laaaaaaaabb..',
    '.laaaaaaaaaabb.',
    '.laaaaaaaaaabb.',
  ),
  mane: behind(
    -1,
    2,
    '.hhhhhhhhhhhhj.',
    '.hhhhhhhhhhhhj.',
    '.hhhhhhhhhhhhj.',
    '.hhhhhhhhhhhhj.',
    '.hhhhhhhhhhhhj.',
    '.hhhhhhhhhhhhj.',
    'hhhhhhhhhhhhhjj',
    'hhhhhhhhhhhhhjj',
    'hhhhhhhhhhhhhjj',
    '.hhhh.....hhjj.',
    '..hh.......jj..',
  ),
  wings: both(
    3,
    '.......cc',
    '.....cccc',
    '...cccccc',
    '..ccccwcc',
    '..cccwcc.',
    '...cwcc..',
    '...cc....',
  ),
  bat: both(3, '.....a...', '....aab..', '...aaabb.', '..aaaaabb', '..aabab.b', '..ab.b...'),
  fan: both(
    5,
    '......c..',
    '.....hh.c',
    '...c.hhhh',
    '..hhhhh.c',
    '..hhhhhhh',
    '...hhhhc.',
    '...hhhh..',
  ),
  spikes: both(
    5,
    '...c.....',
    '..aac....',
    '...aaac..',
    '..aaab...',
    '...aaaac.',
    '..aaab...',
    '...aaac..',
  ),
  legs: both(
    5,
    '....aaa..',
    '...a...a.',
    '..a.....a',
    '...aaa..c',
    '..a...a..',
    '......a..',
    '......c..',
  ),
  orbs: both(
    1,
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
    5,
    '....g....',
    '..gggg...',
    '.....gg..',
    '...ggg.g.',
    '..g..gg..',
    '...gg....',
    '....ggg..',
  ),
  aura: both(
    2,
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
  tail: behind(9, 6, '....hh', '.....h', '.....h', '....hh', '...hh.', '.hhh..', 'hh....'),
  pack: behind(11, 3, '..c.', '..k.', 'aaa.', 'aaab', 'accb', 'aaab', 'aaab', 'bbbb'),
  quiver: behind(11, 2, 'c.c.', 'cc.c', '.t.t', 'aaa.', 'aab.', 'aab.', 'aab.'),
  hilt: behind(10, 0, '....c', '...t.', '.ct..', '..c..', '.w.c.', 'w....'),
  disc: behind(
    -2,
    -3,
    '......ccccc......',
    '...ccc.....ccc...',
    '..c...........c..',
    '.c.............c.',
    '.c.............c.',
    'c...............c',
    'c...............c',
    'c...............c',
    'c...............c',
    'c...............c',
    '.c.............c.',
    '.c.............c.',
    '..c...........c..',
    '...ccc.....ccc...',
    '......ccccc......',
  ),
} as const satisfies Record<string, Piece>

export type Feature = keyof typeof FEATURES

const TURN: Record<Look, number> = { left: -1, ahead: 0, right: 1 }

/** The piece as it sits when he looks that way. */
export const feature = (name: Feature, look: Look): Piece => {
  const piece: Piece = FEATURES[name]
  return piece.turns ? { ...piece, x: piece.x + TURN[look] } : piece
}
