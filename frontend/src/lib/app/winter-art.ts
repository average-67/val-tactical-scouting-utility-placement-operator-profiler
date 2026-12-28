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
  P: '#ff3d9a', // neon, in capitals
  C: '#25e0ff',
  Y: '#ffe14d',
  x: 'var(--snow-wall)',
  z: 'var(--snow-wall-light)',
}

export type Look = 'left' | 'ahead' | 'right'

const FACE: Record<Look, string[]> = {
  left: ['.kkkwwwkkkww.', '.kiqwwwkiqws.', '.kqqwowkqqws.', '..ppwwwppss..'],
  ahead: ['.wkkkwwwkkkw.', '.wkiqwwwkiqs.', '.wkqqwowkqqs.', '..ppwwwwspp..'],
  right: ['.wwkkkwwwkkk.', '.wwkiqwwwkiq.', '.wwkqqwowkqq.', '..wppwwwwpp..'],
}

/** Four ways to dress in a neon city, on his own grid: `a` coat, `l` its light, `e` its shade, `b` trim, `y` its light, `z` its shade. */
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

export const CHICK = [
  '...yyy...',
  '.yyyyyyy.',
  '.ywwnwwy.',
  '.ywkwkwy.',
  '.ypwowpy.',
  '.yyyyyyx.',
  'yyvyyyyxx',
  '.yyyyyxx.',
  '..oo.oo..',
]

/** What the cool one listens to: `a` its case, `b` its trim. */
export const BOOMBOX = [
  '..kkkkkkkkk..',
  '..k.......k..',
  'lllllllllllll',
  'laaaaaaaaaaae',
  'lakkabbbakkae',
  'lakCabbbakCae',
  'lakkaaaaakkae',
  'aeeeeeeeeeeee',
]

/** Our number in neon, over the street. */
export const SIGN = [
  'kkkkkkkkkkk',
  'kPPPPPPPPPk',
  'kPnnnnnnnPk',
  'kPnCCCCCnPk',
  'kPnCnnnnnPk',
  'kPnCCCCCnPk',
  'kPnCnnnCnPk',
  'kPnCCCCCnPk',
  'kPnnnnnnnPk',
  'kPnCCCCCnPk',
  'kPnnnnnCnPk',
  'kPnnnnCnnPk',
  'kPnnnCnnnPk',
  'kPnnnCnnnPk',
  'kPnnnnnnnPk',
  'kPPPPPPPPPk',
  'kkkkkkkkkkk',
  ...Array<string>(9).fill('....kmk....'),
]

/** Towers of a street, each its width and height, and the neon on it. */
const TOWERS: [width: number, height: number, neon?: 'P' | 'C'][] = [
  [9, 12],
  [7, 19, 'P'],
  [12, 9],
  [6, 15],
  [10, 22, 'C'],
  [8, 11],
  [11, 16],
  [5, 24, 'P'],
  [13, 10],
  [8, 18, 'C'],
  [10, 13],
  [6, 20],
  [12, 8],
  [9, 17, 'P'],
]
const SKY = 26 // rows, the mast of the highest tower is in them

/** The city behind the snow: walls `x`, their lit edge `z`, windows and neon. */
export const CITY = Array.from({ length: SKY }, (_, row) =>
  TOWERS.map(([width, height, neon], n) => {
    const up = SKY - row // cells over the ground
    const mast = Math.floor(width / 2)
    return Array.from({ length: width }, (_, x) => {
      if (up > height)
        return neon && x === mast && up <= height + 2 ? (up > height + 1 ? neon : 'x') : '.'
      if (neon && x === 2 && up < height - 1 && up > height - 9) return neon
      if (x === 0 || up === height) return 'z'
      const pane = x % 2 === 0 && up % 3 !== 0 && x < width - 1
      return pane && (x * 7 + Math.floor(up / 3) * 5 + n * 3) % 4 === 0 ? 'Y' : 'x'
    }).join('')
  }).join(''),
)

export const PINE = [
  '........w........',
  '.......wws.......',
  '.......wws.......',
  '......ggggd......',
  '.....wwgggds.....',
  '.....wwwggss.....',
  '....wwwwggsss....',
  '......dPddC......',
  '.....ddddddd.....',
  '.....ggYggdd.....',
  '....Cgggggddd....',
  '...wwgggggddds...',
  '...wwwggggddss...',
  '..wwwwgggggdsss..',
  '.....ddddddd.....',
  '....dCdddPddd....',
  '....ggggggddd....',
  '...ggggPggdddY...',
  '..YgggggggggCdd..',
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
  '....dPd....',
  '...ddddd...',
  '..CgggYdd..',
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
