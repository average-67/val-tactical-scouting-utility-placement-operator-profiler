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
  fedora: {
    on: 1,
    rows: [
      '......llaaa......',
      '.....llaaaab.....',
      '....llaaaaabb....',
      '....ccccccddd....',
      '..llaaaaaaaaabb..',
    ],
  },
  bob: {
    on: 9,
    rows: [
      '......llaab......',
      '....lllaaaabb....',
      '...laallaaaabb...',
      '..llaaaaaaaaabb..',
      '..laallllaaaabb..',
      '..laaaaaaa.aabb..',
      '.llaa.aa....abbb.',
      '.laa.........bbb.',
      '.laa.........abb.',
      '.laa.........abb.',
      '.caa.........abc.',
      '..aa.........bb..',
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
  muffs: {
    on: 6,
    rows: [
      '.....aaaaaaa.....',
      '....l.......b....',
      '...l.........b...',
      '..l...........b..',
      '.lcc.........cdb.',
      '.ccc.........cdd.',
      '.lcc.........cdb.',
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

/** What he wears and holds, and why. */
export type Outfit = {
  hat: Hat
  /** in his hand when something is picked on the page */
  thing?: Thing
  scarf: string
  tip?: string
}

export type Style = readonly [
  hat: Hat[0],
  thing: Thing[0],
  main: string,
  trim: string,
  hair?: string,
]

/** One look in two colours: a hat or a head of hair, a scarf, and what he holds. */
export const outfit = ([hat, held, main, trim, hair]: Style, tip?: string): Outfit => ({
  hat: [hat, hair ?? main, trim],
  thing: [held, main, trim],
  scarf: trim,
  tip,
})

/** What he may come in when nothing is picked. */
export const LOOKS: Outfit[] = [
  { hat: ['santa', '#e0384f', '#ffffff'], scarf: '#1fa08c' },
  { hat: ['beanie', '#2f9d94', '#f3e6d0'], scarf: '#e0384f' },
  { hat: ['muffs', '#4a4480', '#ff5fa2'], scarf: '#ffc23e' },
  { hat: ['top', '#33334d', '#e0384f'], scarf: '#e0384f' },
]
const first = Math.floor(Math.random() * LOOKS.length)
/** One of them for the whole visit, and another for the snowman at the foot of the page, beside a penguin in the first hat. */
export const DEFAULT = LOOKS[first]
export const OTHER = LOOKS[1 + ((first + 1) % (LOOKS.length - 1))]
