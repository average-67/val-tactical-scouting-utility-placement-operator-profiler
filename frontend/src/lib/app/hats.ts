import type { Feature } from './features'
import { type Thing, thing, type Use } from './things'
import { type Coat, light, shade } from './winter-art'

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

/** What makes him that character and no other: features, the colour of hair, skin and arms, and the cut of the coat. */
type Traits = {
  on?: readonly Feature[]
  hair?: string
  skin?: string
  arms?: string
  cut?: Coat
}

/** What he wears and holds, and why. */
export type Outfit = Traits & {
  hat: Hat
  thing: Thing
  coat: string
  scarf: string
  cut: Coat
  tip?: string
}

export type Style = readonly [
  hat: Hat[0],
  thing: Thing[0],
  main: string,
  trim: string,
  traits?: Traits,
]

const HAIR: Hat[0][] = ['tuft', 'buns', 'mohawk', 'braids', 'ears', 'bob']
const LOUD: Hat[0][] = ['buns', 'mohawk', 'ears', 'headset']
const CUT: Record<Use, Coat> = { shoot: 'trench', swing: 'vest', lift: 'fur' }
/** Loud hair goes with vinyl. Else a gun wants a trench coat, a blade a vest, magic a fur collar. */
const cutOf = (hat: Hat[0], held: Thing[0]) =>
  LOUD.includes(hat) ? 'vinyl' : CUT[thing([held, '', '']).use]

/** One look in two colours, with the traits of who he is. */
export const outfit = ([hat, held, main, trim, traits]: Style, tip?: string): Outfit => ({
  hat: [hat, (HAIR.includes(hat) && traits?.hair) || main, trim],
  thing: [held, main, trim],
  coat: main,
  scarf: trim,
  cut: cutOf(hat, held),
  ...traits,
  tip,
})

/** What he may come in when nothing is picked. */
export const LOOKS: Style[] = [
  // black, dark red and glass
  ['fedora', 'umbrella', '#8a6a4c', '#25e0ff', { cut: 'trench' }],
  ['tuft', 'case', '#33334d', '#c22f45', { on: ['visor'], hair: '#d6d3e6', cut: 'trench' }],
  ['headset', 'katana', '#4a3f78', '#ff3d9a', { on: ['glow'], cut: 'trench' }],
  // vinyl and hair spray
  ['buns', 'keytar', '#19b8b0', '#ffd23e', { on: ['paint'], hair: '#ff5fa2' }],
  ['mohawk', 'keytar', '#ff8a2e', '#ff3d9a', { on: ['shades'], hair: '#8dee4a' }],
  ['hood', 'lantern', '#ffd23e', '#25e0ff', { on: ['filters'], cut: 'vinyl' }],
  // fur and gold
  ['bob', 'orb', '#7a3fc4', '#ffd24a', { on: ['glow'], hair: '#e9dcff' }],
  ['top', 'card', '#4a3590', '#ffd24a', { on: ['odd'] }],
  // worn and patched
  ['cap', 'hammer', '#8a5a3a', '#d8b35a', { on: ['patch'] }],
  ['beanie', 'noodles', '#6f7040', '#d2622e', { on: ['tache'], hair: '#6a4a34', cut: 'vest' }],
]
const first = Math.floor(Math.random() * LOOKS.length)
/** One of them for the whole visit, and another for the snowman at the foot of the page, who takes the next one with every click. */
export const DEFAULT = outfit(LOOKS[first])
export const other = (turn: number) =>
  outfit(LOOKS[(first + LOOKS.length / 2 + turn) % LOOKS.length])
