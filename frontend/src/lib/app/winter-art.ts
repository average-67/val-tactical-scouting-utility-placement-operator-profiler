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

/** Four ways to dress, on his own grid: `a` coat, `l` its light, `e` its shade, `b` trim, `y` its light, `z` its shade. */
const COATS = {
  // a long coat, collar up, belted
  trench: [
    '.la.bbbbb.ae.',
    '.laabbbbbaee.',
    'llaaebybeaaee',
    'tlaaaebeaaaet',
    '.kkkkkckkkkk.',
    '.laaaaeaaaee.',
    'llaaae.eaaaee',
  ],
  // a shiny PVC jacket over bright trousers
  vinyl: [
    '..bvaaaaaeb..',
    '.bllaakaaaeb.',
    'llvaaakaavaee',
    'tlvaaakaavaet',
    '.bbbbbbbbbbb.',
    '..yybz.ybbz..',
    '..kkkk.kkkk..',
  ],
  // a coat with a big fur collar and gold buttons
  fur: [
    '.ffvfffffvff.',
    'fvffffsffffvf',
    '.ffffaeaffff.',
    'tlaaacecaaaet',
    '.laaaeeeaaae.',
    '.laaacecaaae.',
    'llaaaeeeaaaee',
  ],
  // a worn vest with patches
  vest: [
    '..fffffffff..',
    '.laffskffaae.',
    'tlaaaakaabbet',
    '.lybaakaabbe.',
    '.lbbaakaaaae.',
    '.fffffffffff.',
    '..wwwwwwwss..',
  ],
}
export type Coat = keyof typeof COATS

/** A big head with big eyes over a small body in a coat. */
export const snowman = (look: Look, coat: Coat) => [
  '...wwwwwww...',
  '..wwwwwwwww..',
  '.wwwwwwwwwww.',
  '.wwwwwwwwwww.',
  ...FACE[look],
  ...COATS[coat],
]

/** On a case: a hat and a trench coat. */
export const PENGUIN = [
  '....llaaa....',
  '...llaaaae...',
  '...bbbbbbb...',
  '.llaaaaaaaee.',
  '..nwwwnwwwn..',
  '..nwkwwwkwn..',
  '..nwkwowkwn..',
  '..nppwowppn..',
  '.la.bbbbb.ae.',
  '.laabbbbbaee.',
  'nlaaaebeaaaen',
  'nkkkkkckkkkkn',
  '.laaaaeaaaee.',
  '.laaae.eaaee.',
  '..ooo...ooo..',
]

/** In a clear raincoat, under an umbrella with a lit pole. */
export const RAIN_PENGUIN = [
  '.........C..........',
  '.....yyyyyyyyy......',
  '..yyyuuvuuuuuuyyy...',
  '.yuuuuvuuuuuuuuuuy..',
  'yuuuuvuuuuuuuuuuuuy.',
  'y..y...y..C.y...y..y',
  '....yyyyyyC.........',
  '...ymmnnnnyC........',
  '..ymnnnnnnnC........',
  '..ywwwnnwwwyC.......',
  '..ywkwwwwkwyC.......',
  '..ywkwoowkwyC.......',
  '..yppwoowppy.C......',
  '...yyyyyyyy..C......',
  '..uvuuyyuuuxxC......',
  '.uuvuuyyuuuxxkk.....',
  '.u.vuuyyuuux.k......',
  '..uvuuyyuuux..k.....',
  '...ooo..ooo.........',
]

/** On a night off. */
export const COOL_PENGUIN = [
  '.....PP.P...',
  '...PPPPPP...',
  '..PPPPPPnn..',
  '.nPPPnnnnnn.',
  '.kkkkkkkkkk.',
  '.kCCvkPPvPk.',
  '.nkkkookkkn.',
  '..nwwoowwn..',
  '..bvaaaaeb..',
  '.llvakkaaee.',
  'nlvaakkavaen',
  'n.bbbbbbbb.n',
  '..ooo..ooo..',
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
