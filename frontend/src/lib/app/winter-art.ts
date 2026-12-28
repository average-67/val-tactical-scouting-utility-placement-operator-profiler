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
}

export type Look = 'left' | 'ahead' | 'right'

const FACE: Record<Look, string[]> = {
  left: ['.kkkwwwkkkww.', '.kiqwwwkiqws.', '.kqqwowkqqws.', '..ppwwwppss..'],
  ahead: ['.wkkkwwwkkkw.', '.wkiqwwwkiqs.', '.wkqqwowkqqs.', '..ppwwwwspp..'],
  right: ['.wwkkkwwwkkk.', '.wwkiqwwwkiq.', '.wwkqqwowkqq.', '..wppwwwwpp..'],
}

/** A big head with big eyes over a small round body. Under a coat (`a`, its light `l` and shade `e`, a scarf and buttons in `b`) he is the same snowman. */
export const snowman = (look: Look) => [
  '...wwwwwww...',
  '..wwwwwwwww..',
  '.wwwwwwwwwww.',
  '.wwwwwwwwwww.',
  ...FACE[look],
  '...bbbbbbb...',
  't.llaabaaee.t',
  '.tlaaabaaaet.',
  '..laaabaaee..',
  '..wwwwwwwss..',
  '...wwwwsss...',
]

/** The scarf is `b`. */
export const PENGUIN = [
  '...mmnnnn...',
  '..mmnnnnnn..',
  '.mnnnnnnnnn.',
  '.nwwwnnwwwn.',
  '.nwkwwwwkwn.',
  '.nwkwoowkwn.',
  '.nppwoowppn.',
  '..bbbbbbbb..',
  '.nnwwwwwwnn.',
  'nnwwwwwwwsnn',
  'n.wwwwwwss.n',
  '..nwwwwssn..',
  '..ooo..ooo..',
]

/** The same one on a day off. */
export const COOL_PENGUIN = PENGUIN.with(4, '.kkkkkkkkkk.').with(5, '.nkikookikn.')

export const CHICK = [
  '...nnn...',
  '.nnnnnnn.',
  '.nwwnwwn.',
  '.nwkwkwn.',
  '.npwowpn.',
  '.ffffffs.',
  'ffffffffs',
  '.fffffss.',
  '..oo.oo..',
]

/** What the cool one listens to: `a` its case, `c` its trim. */
export const BOOMBOX = [
  '..kkkkkkkkk..',
  '..k.......k..',
  'lllllllllllll',
  'laaaaaaaaaaae',
  'lakkacccakkae',
  'lakiacccakiae',
  'lakkaaaaakkae',
  'aeeeeeeeeeeee',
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
