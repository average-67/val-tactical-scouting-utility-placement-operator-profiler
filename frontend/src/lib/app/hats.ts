import type { Feature } from './features'
import type { Thing } from './things'
import { light, shade } from './winter-art'

/** Hats and hair for the snowman, on a grid two cells wider than he is on each side: `a` main, `l` its light, `b` its shade, `c` trim, `d` its shade. The last `on` rows lie over his head and leave his face open. */
export const HATS = {
  beanie: {
    on: 2,
    rows: [
      '.......www.......',
      '.......wws.......',
      '.....llaaabb.....',
      '....llaaaaabb....',
      '...llaaaaaaabb...',
      '...cccccccccdd...',
    ],
  },
  santa: {
    on: 2,
    rows: [
      '......laaaa......',
      '....llaaaaaab....',
      '...llaaaaaaaabb..',
      '...laaaaaaabbabb.',
      '...laaaaaaaabb.b.',
      '..wwwwwwwwwwss.ws',
    ],
  },
  top: {
    on: 1,
    rows: [
      '....llaaaaabb....',
      '....llaaaaabb....',
      '....llaaaaabb....',
      '....ccccccddd....',
      '..laaaaaaaaaabb..',
    ],
  },
  wizard: {
    on: 1,
    rows: [
      '..........aa.....',
      '.........lab.....',
      '.......llaab.....',
      '......llaaabb....',
      '.....llacaaabb...',
      '.cccccccccccdddd.',
    ],
  },
  brim: {
    on: 1,
    rows: [
      '.....laa.aab.....',
      '....llaaaaabb....',
      '....llaaaaabb....',
      'l...ccccccddd...b',
      'laaaaaaaaaaaaaabb',
    ],
  },
  cap: {
    on: 2,
    rows: [
      '......laaab......',
      '....llaaaaabb....',
      '...llaaaaaaabb...',
      '...laaaaaaaabb...',
      'cccccccaaaaabb...',
    ],
  },
  ranger: {
    on: 1,
    rows: [
      '............cc...',
      '...........cd....',
      '.......llaacb....',
      '.....llaaaacbb...',
      '...llaaaaaaaabb..',
      '.laaaaaaaaaabbb..',
    ],
  },
  tricorne: {
    on: 1,
    rows: [
      '......laaab......',
      '..l.laaacaaab.b..',
      '..llaaaaccaaabb..',
      '.llaaaaaaaaaaabb.',
      '.ccccccccccccddd.',
    ],
  },
  hardhat: {
    on: 2,
    rows: [
      '.......ccc.......',
      '.....llacabb.....',
      '....llaacaabb....',
      '...llaaacaaabb...',
      '...laaaacaaabb...',
      '..bbbbbbbbbbbbb..',
    ],
  },
  crown: {
    on: 1,
    rows: ['....c...c...c....', '....cc.ccc.cc....', '....ccacacacd....', '....ccccccddd....'],
  },
  flowers: {
    on: 2,
    rows: ['...cac.cac.cac...', '..gcacgcacgcacg..', '...ggcgggcggcg...'],
  },
  halo: {
    on: 0,
    rows: ['....ccccccccc....', '...c.........d...', '....ccccccddd....', '.................'],
  },
  mohawk: {
    on: 2,
    rows: [
      '........aa.......',
      '.....a.laa.a.....',
      '.....lalaaba.....',
      '......laaab......',
      '......laaab......',
      '......laaab......',
    ],
  },
  horns: {
    on: 2,
    rows: [
      '.w.............s.',
      '.ww...........ss.',
      '..ww.llaaabb.ss..',
      '..wwllaaaaabbss..',
      '...llaaaaaaabb...',
      '...ccccccccddd...',
    ],
  },
  helmet: {
    on: 8,
    rows: [
      '........c........',
      '.......ccc.......',
      '.....llaaabb.....',
      '....llaaaaabb....',
      '...llaaaaaaabb...',
      '...laaaaaaaabb...',
      '..llccccccccdbb..',
      '..la.........bb..',
      '..la.........bb..',
      '..la.........bb..',
      '..laa.......abb..',
      '...aa.......bb...',
    ],
  },
  hood: {
    on: 8,
    rows: [
      '.........aa......',
      '......llaaab.....',
      '....llaaaaabb....',
      '...llaaaaaaabb...',
      '..llaabbbbbaabb..',
      '..la.........bb..',
      '..la.........bb..',
      '..la.........bb..',
      '..la.........bb..',
      '..laa.......abb..',
      '...laa.....abb...',
    ],
  },
  fur: {
    on: 8,
    rows: [
      '.....llaaabb.....',
      '...cccccccccdd...',
      '..cccccccccccdd..',
      '..ccc.......ddd..',
      '..cc.........dd..',
      '..cc.........dd..',
      '..cc.........dd..',
      '..cc.........dd..',
      '..cc.........dd..',
      '..ccc.......ddd..',
    ],
  },
  headset: {
    on: 7,
    rows: [
      '.....llaaabb.....',
      '...la.......bb...',
      '..la.........bb..',
      '..l...........b..',
      '.lcc.........cdb.',
      '.lcc.........cdb.',
      '.lcc.........cdb.',
      '..aaa............',
    ],
  },
  tuft: {
    on: 6,
    rows: [
      '.......a..a......',
      '....a.laa.ab.a...',
      '....laallaaab....',
      '..alaaaaaaaaabb..',
      '...laallllaaabb..',
      '..laaaaaaaaaaab..',
      '..laa.aa.aaa.ab..',
      '..la..........b..',
      '..a...........b..',
    ],
  },
  buns: {
    on: 6,
    rows: [
      '..laa.......aab..',
      '.llaab.....laabb.',
      '.laaacc...ccaabb.',
      '..abllaaaaabbab..',
      '...llallllaaabb..',
      '..laaaaaaaaaaab..',
      '..laa.aaa.aaaab..',
      '..la..........b..',
      '..a...........b..',
    ],
  },
  ears: {
    on: 5,
    rows: [
      '...a.........b...',
      '...la.......ab...',
      '...lca.....acb...',
      '...lccaaaaaccb...',
      '...laallllaaab...',
      '..laaaaaaaaaaab..',
      '..laaaaaaaaaaab..',
      '..laa.aaa.aaaab..',
      '..a...........b..',
    ],
  },
  braids: {
    on: 13,
    rows: [
      '......laaab......',
      '....llaaaaabb....',
      '...llallllaabb...',
      '..llaaaaaaaaabb..',
      '..laaaaaaaaaaab..',
      '..laa.aaa.aaaab..',
      '..la.........bb..',
      '..la.........bb..',
      '.la...........bb.',
      '.laa.........abb.',
      '.la...........bb.',
      '.laa.........abb.',
      '.la...........bb.',
      '.cc...........cc.',
      '..a...........b..',
    ],
  },
} as const

/** A hat in its colours: shape, main, trim. */
export type Hat = readonly [shape: keyof typeof HATS, main: string, trim: string]

export const drawn = ([shape, main, trim]: Hat) => ({
  rows: HATS[shape].rows as readonly string[],
  rise: HATS[shape].rows.length - HATS[shape].on,
  fills: { a: main, l: light(main), b: shade(main), c: trim, d: shade(trim) },
})

/** What makes him that character and no other: features, and the colour of hair, skin and arms. */
type Traits = { on?: readonly Feature[]; hair?: string; skin?: string; arms?: string }

/** What he wears and holds, and why. */
export type Outfit = Traits & { hat: Hat; thing: Thing; coat: string; scarf: string; tip?: string }

export type Style = readonly [
  hat: Hat[0],
  thing: Thing[0],
  main: string,
  trim: string,
  traits?: Traits,
]

const HAIR: Hat[0][] = ['tuft', 'buns', 'mohawk', 'braids', 'ears']

/** One look in two colours, with the traits of who he is. */
export const outfit = ([hat, held, main, trim, traits]: Style, tip?: string): Outfit => ({
  hat: [hat, (HAIR.includes(hat) && traits?.hair) || main, trim],
  thing: [held, main, trim],
  coat: main,
  scarf: trim,
  ...traits,
  tip,
})

/** What he may come in when nothing is picked. */
export const LOOKS: Style[] = [
  ['santa', 'gift', '#c23a45', '#f3f7fa'],
  ['top', 'card', '#5b6270', '#d8a63a'],
  ['wizard', 'book', '#5a62d6', '#f0c24b'],
  ['crown', 'shield', '#b83f4a', '#f0c24b'],
  ['ranger', 'bow', '#4c9a5b', '#e5484d'],
  ['tricorne', 'hook', '#7a5236', '#f0c24b'],
  ['headset', 'bolt', '#4a5f8a', '#23c4b0'],
  ['ears', 'lantern', '#e07b3c', '#f6e3d3'],
  ['hardhat', 'hammer', '#e8b22f', '#f7dc8b'],
  ['cap', 'flag', '#2f8f9d', '#f0c24b'],
  ['beanie', 'coin', '#c4506a', '#f0c24b'],
  ['helmet', 'sword', '#5a7a9a', '#d8a63a'],
]
/** One of them for the whole visit, the same on every snowman. */
export const DEFAULT = outfit(LOOKS[Math.floor(Math.random() * LOOKS.length)])
