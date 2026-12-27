import type { Feature } from './features'
import type { Thing } from './things'

/** Hats for the snowman, on his own grid of 11 cells: `a` main, `b` its shade, `c` trim. They hang behind him, and the last `on` rows go down beside his face. */
export const HATS = {
  beanie: { on: 0, rows: ['.....w.....', '....aaa....', '...aaaab...', '...ccccc...'] },
  santa: { on: 0, rows: ['....aaaa...', '...aaaabaa.', '...aaaab.w.', '..wwwwwww..'] },
  top: { on: 0, rows: ['...aaaab...', '...aaaab...', '...ccccc...', '..aaaaabb..'] },
  wizard: {
    on: 0,
    rows: ['.......a...', '.....aab...', '....aaab...', '...aacab...', '.ccccccccc.'],
  },
  brim: { on: 0, rows: ['....aaa....', '...aaaab...', '...ccccc...', '.aaaaaaabb.'] },
  cap: { on: 0, rows: ['....aaa....', '...aaaab...', '.ccaaaaab..'] },
  ranger: { on: 0, rows: ['........c..', '.....aac...', '...aaaab...', '.aaaaaabb..'] },
  tricorne: { on: 0, rows: ['....aaa....', '.a.aacaa.b.', '.aaaaaaabb.', '..ccccccc..'] },
  hardhat: { on: 0, rows: ['.....c.....', '...aacab...', '..aaacaab..', '..bbbbbbb..'] },
  crown: { on: 0, rows: ['...c.c.c...', '...cacac...', '...ccccc...'] },
  flowers: { on: 0, rows: ['..c.c.c.c..', '..acacaca..'] },
  halo: { on: 0, rows: ['...ccccc...', '..c.....c..', '...ccccc...', '...........'] },
  mohawk: { on: 0, rows: ['...c.c.c...', '...cacac...', '...aaaaa...'] },
  horns: {
    on: 1,
    rows: ['.w.......w.', '.ww.aaa.ww.', '..waaaabw..', '..ccccccc..', '..c.....c..'],
  },
  helmet: {
    on: 3,
    rows: [
      '.....c.....',
      '....ccc....',
      '...aaaab...',
      '..aaaaaab..',
      '..a.....b..',
      '..a.....b..',
      '..a.....b..',
    ],
  },
  hood: {
    on: 4,
    rows: [
      '......a....',
      '....aaab...',
      '..aaaaaab..',
      '.aa.....bb.',
      '.aa.....bb.',
      '.aa.....bb.',
      '..a.....b..',
    ],
  },
  fur: { on: 3, rows: ['...aaaaa...', '..ccccccc..', '..c.....c..', '..c.....c..', '..c.....c..'] },
  headset: { on: 3, rows: ['...aaaaa...', '..a.....b..', '.cc.....cc.', '.cc.....cc.'] },
  tuft: {
    on: 2,
    rows: ['.....a.a...', '...aaaaab..', '..aaaaaabb.', '..a.....b..', '........b..'],
  },
  buns: { on: 1, rows: ['.aa.....bb.', '.aac...cbb.', '...aaaab...', '..a.....b..'] },
  ears: { on: 1, rows: ['..a.....b..', '..aa...bb..', '..acaaacb..', '..a.....b..'] },
  braids: {
    on: 8,
    rows: [
      '...aaaaa...',
      '..a.....b..',
      '..a.....b..',
      '.aa.....bb.',
      '.a.......b.',
      '.a.......b.',
      '.a.......b.',
      '.a.......b.',
      '.c.......c.',
    ],
  },
} as const

/** A hat in its colours: shape, main, trim. */
export type Hat = readonly [shape: keyof typeof HATS, main: string, trim: string]

export const drawn = ([shape, main, trim]: Hat) => ({
  rows: HATS[shape].rows as readonly string[],
  rise: HATS[shape].rows.length - HATS[shape].on,
  fills: { a: main, b: `color-mix(in oklab, ${main} 72%, black)`, c: trim },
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

/** What he puts on when he is clicked with nothing picked, one after the other. */
const SPARE: Style[] = [
  ['top', 'card', '#5b6270', '#d8a63a'],
  ['wizard', 'staff', '#5a62d6', '#f0c24b'],
  ['crown', 'sword', '#b83f4a', '#f0c24b'],
  ['ranger', 'bow', '#4c9a5b', '#e5484d'],
  ['tricorne', 'hook', '#7a5236', '#f0c24b'],
  ['headset', 'bolt', '#4a5f8a', '#23c4b0'],
  ['ears', 'lantern', '#e07b3c', '#f6e3d3'],
  ['hardhat', 'hammer', '#e8b22f', '#f7dc8b'],
]
export const spare = (n: number) => outfit(SPARE[n % SPARE.length])

const SANTA: Hat = ['santa', '#d9434e', '#f3f7fa']
/** With nothing picked: he keeps what the page gives him to hold, under a red hat in December. */
export const seasonal = (own?: Outfit, month = new Date().getMonth()): Outfit => {
  const base = own ?? outfit(['beanie', 'gift', '#c23a45', '#f3f7fa'])
  return month === 11 ? { ...base, hat: SANTA } : base
}
