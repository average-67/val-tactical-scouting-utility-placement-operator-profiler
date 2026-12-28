/** The winter drawings: one letter is one pixel cell. */
export const CELL = 3
export const FINE = 2 // the figures have more detail than the drifts

export type Fills = Record<string, string>
export type Part = { ink: string; d: string }

/** Cel shading: the shade of every colour leans to indigo, its light to white. */
export const shade = (of: string, by = 38) => `color-mix(in oklab, ${of} ${100 - by}%, #2a1f5c)`
export const light = (of: string, by = 48) => `color-mix(in oklab, ${of} ${100 - by}%, white)`

export const SNOW: Fills = {
  w: 'var(--snow-cap)',
  s: 'var(--snow-shade)',
  k: 'var(--snow-ink)',
  q: 'var(--snow-iris)',
  i: 'var(--snow-shine)',
  v: '#ffffff',
  p: 'var(--snow-blush)',
  o: 'var(--snow-nose)',
  t: 'var(--snow-twig)',
  g: 'var(--snow-pine)',
  d: 'var(--snow-pine-dark)',
  n: 'var(--snow-navy)',
  m: 'var(--snow-navy-light)',
  f: 'var(--snow-down)',
  c: '#ffd24a', // brass and gold
  P: '#ff3d9a', // glowing, in capitals
  C: '#25e0ff',
}

export type Look = 'left' | 'ahead' | 'right'

const FACE: Record<Look, string[]> = {
  left: ['.kkkwwwkkkww.', '.kiqwwwkiqws.', '.kqqwowkqqws.', '..ppwwwppss..'],
  ahead: ['.wkkkwwwkkkw.', '.wkiqwwwkiqs.', '.wkqqwowkqqs.', '..ppwwwwspp..'],
  right: ['.wwkkkwwwkkk.', '.wwkiqwwwkiq.', '.wwkqqwowkqq.', '..wppwwwwpp..'],
}

/** A big head with big eyes over a round body: a scarf, two buttons and twigs for arms. `b` scarf, `y` its light, `z` its shade. */
export const snowman = (look: Look) => [
  '...wwwwwww...',
  '..wwwwwwwww..',
  '.wwwwwwwwwww.',
  '.wwwwwwwwwww.',
  ...FACE[look],
  '..ybbbbbbbz..',
  't.wwwwwwbbz.t',
  '.twwwkwwybzt.',
  '.wwwwwwwwbzs.',
  '.wwwwkwwwwss.',
  '.wwwwwwwwwss.',
  '..wwwwwwsss..',
]

/** As tall as he is, in the same scarf. */
export const PENGUIN = [
  '....nnnnn....',
  '...mnnnnnn...',
  '..mnnnnnnnn..',
  '..nwwwnwwwn..',
  '..nwkwwwkwn..',
  '..nwkwowkwn..',
  '..nppwowppn..',
  '..ybbbbbbbz..',
  '.mnwwwwbbznn.',
  'mnwwwwwybzwnn',
  'n.wwwwwwwbs.n',
  '..nwwwwwwsn..',
  '..nnwwwwsnn..',
  '...ooo.ooo...',
]

/** The only neon in the snow: glasses that glow. */
export const COOL_PENGUIN = PENGUIN.with(3, '..nnnnnnnnn..')
  .with(4, '.kkCCCkPPPkk.')
  .with(5, '..kCCkokPPk..')

/** On top of a tree. */
export const STAR = ['..c..', 'ccvcc', '.ccc.', '.c.c.']

/** Two presents under a tree: `a` and `x` the paper, `y` and `u` the ribbons. */
export const GIFTS = [
  '...y.y.......',
  '....y....u.u.',
  '.aaayaaa..u..',
  '.yyyyyyyxxuxx',
  '.aaayaaaxxuxx',
  '.aaayaaaxxuxx',
]

export const PINE = [
  '........w........',
  '.......wws.......',
  '.......wws.......',
  '......ggggd......',
  '.....wwgggds.....',
  '.....wwwggss.....',
  '....wwwwggsss....',
  '......ddddd......',
  '.....ddddddd.....',
  '.....gggggdd.....',
  '....ggggggddd....',
  '...wwgggggddds...',
  '...wwwggggddss...',
  '..wwwwgggggdsss..',
  '.....ddddddd.....',
  '....ddddddddd....',
  '....ggggggddd....',
  '...gggggggdddd...',
  '..gggggggggdddd..',
  '.wwggggggggdddds.',
  '.wwwgggggggdddss.',
  'wwwwgggggggdddsss',
  '.......ttt.......',
  '.......ttt.......',
]

export const YOUNG_PINE = [
  '.....w.....',
  '....wws....',
  '....wws....',
  '...wwggs...',
  '...wwwss...',
  '..wwwwsss..',
  '....ddd....',
  '...ddddd...',
  '..gggggdd..',
  '..wwgggds..',
  '.wwwgggdss.',
  'wwwwgggdsss',
  '.....t.....',
  '.....t.....',
]

/** A tree whose snow has fallen off. */
export const bare = (rows: string[]) => rows.map((r) => r.replace(/w/g, 'g').replace(/s/g, 'd'))

/** One path per letter. */
export function parts(rows: readonly string[]): Part[] {
  const found = new Map<string, string>()
  rows.forEach((row, y) =>
    [...row].forEach((ink, x) => {
      if (ink !== '.') found.set(ink, `${found.get(ink) ?? ''}M${x} ${y}h1v1h-1z`)
    }),
  )
  return [...found].map(([ink, d]) => ({ ink, d }))
}
