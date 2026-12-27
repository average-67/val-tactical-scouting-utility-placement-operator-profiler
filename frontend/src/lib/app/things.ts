/** What the snowman holds, cell by cell: `a` main, `b` its shade, `c` trim, `w` and `s` metal, `k` dark, `t` wood. He grips the cell `at`. */
export type Drawn = { rows: readonly string[]; at: readonly [x: number, y: number]; use: Use }
/** A real picture, shrunk to pixels `cells` wide (half the size of his own). He grips it `at` this share of its width and height. */
export type Picture = {
  src: string
  /** height over width */
  tall: number
  cells: number
  at: readonly [x: number, y: number]
  use: Use
  /** the colour of a picture that is only a shape */
  tint?: string
}
/** How he uses it when he is clicked. */
export type Use = 'swing' | 'shoot' | 'lift'

const swing = (x: number, y: number, ...rows: string[]): Drawn => ({
  rows,
  at: [x, y],
  use: 'swing',
})
export const shoot = (x: number, y: number, ...rows: string[]): Drawn => ({
  rows,
  at: [x, y],
  use: 'shoot',
})
const lift = (x: number, y: number, ...rows: string[]): Drawn => ({ rows, at: [x, y], use: 'lift' })

export const THINGS = {
  sword: swing(1, 7, '.w.', '.wa', '.wa', '.wa', '.wa', '.wa', 'ccc', '.t.', '.c.'),
  greatsword: swing(
    2,
    8,
    '..w..',
    '.wwa.',
    '.wwa.',
    '.wsa.',
    '.wsa.',
    '.wsa.',
    '.wsa.',
    'ccccc',
    '..t..',
    '..c..',
  ),
  katana: swing(
    3,
    8,
    'w....',
    '.w...',
    '.wa..',
    '.wa..',
    '..wa.',
    '..wa.',
    '..wa.',
    '..ccc',
    '...t.',
    '...t.',
  ),
  dagger: swing(1, 4, '.w.', '.wa', '.wa', 'ccc', '.t.'),
  axe: swing(3, 6, '.ww..', 'wwatt', 'waatc', 'waat.', '.wwt.', '...t.', '...t.', '...t.', '...c.'),
  hammer: swing(2, 6, 'aaaab', 'acccb', 'aaaab', '..t..', '..t..', '..t..', '..t..', '..c..'),
  scythe: swing(4, 6, '.wwwt', 'wwaat', 'w...t', '....t', '....t', '....t', '....t', '....c'),
  spear: swing(1, 7, '.w.', 'wwa', 'waa', '.c.', '.t.', '.t.', '.t.', '.t.', '.t.', '.t.', '.c.'),
  trident: swing(
    2,
    7,
    'w.w.w',
    'w.w.w',
    'aaaaa',
    '..c..',
    '..t..',
    '..t..',
    '..t..',
    '..t..',
    '..t..',
  ),
  staff: lift(1, 7, '.a.', 'awa', 'aab', 'cbc', '.t.', '.t.', '.t.', '.t.', '.t.', '.t.'),
  bow: shoot(4, 4, '.aa..', 'a.w..', 'a..w.', 'a..w.', 'ctttt', 'a..w.', 'a..w.', 'a.w..', '.aa..'),
  crossbow: shoot(
    6,
    3,
    '.a......',
    'a.......',
    'accaaa..',
    'wttttttt',
    'accaaat.',
    'a.....t.',
    '.a......',
  ),
  pistol: shoot(4, 2, 'saaaac', 'sbbbba', '...caa', '....aa'),
  smg: shoot(5, 2, '..c....', 'saaaaaa', '..bacaa', '..b..aa', '..b....'),
  rifle: shoot(6, 2, '....ccc...', 'ssaaaaaaaa', '...cbabaab', '....b..a.b', '....b.....'),
  shotgun: shoot(6, 2, 'sssssaaa..', 'ssttttaaaa', '......aaab', '.......a.b'),
  sniper: shoot(7, 3, '.....cccc..', '......cc...', 'sssaaaaaaaa', '....b..aa.b', '....b..a..b'),
  heavy: shoot(7, 3, '.....ccc...', 'sssaaaaaaa.', 'sssbbbaaaab', '....cc.aa.b', '....cc.....'),
  launcher: shoot(
    5,
    4,
    'c........c',
    'caaaaaaaac',
    'kawwaaaaab',
    'cbbbbbbbbc',
    'c...tt...c',
    '....tt....',
  ),
  shield: lift(
    5,
    4,
    '.aaaaa.',
    'accwcca',
    'accwcca',
    'awwwwwa',
    'accwccb',
    'accwccb',
    '.acwcb.',
    '..abb..',
    '...b...',
  ),
  fist: swing(4, 3, '.aaaa.', 'awaaab', 'aaaaab', 'awaaab', 'aaaabb', '.ccccc'),
  claw: swing(3, 4, 'w.w.w', 'w.w.w', 'wawaw', 'aaaab', '.aabb', '..cc.'),
  anchor: swing(
    5,
    4,
    '..ccc..',
    '..c.c..',
    '.wwwww.',
    '...w...',
    '...w...',
    'w..w..w',
    'ww.w.ww',
    '.wwwww.',
  ),
  hook: swing(3, 5, '.www.', 'w...w', 'w...w', '....s', '...s.', '...s.', '...s.'),
  book: lift(5, 3, '.aaaaa', 'aaaaab', 'aaccab', 'aaccab', 'aaaaab', 'wwwwwb'),
  lantern: lift(2, 0, '.ttt.', '..t..', '.aaa.', 'accca', 'acwca', 'accca', '.aaa.'),
  orb: lift(5, 4, '.aaa..', 'awwaa.', 'awaaab', 'aaaaab', 'aaaabb', '.abbb.'),
  star: lift(4, 4, '...c...', '..cwc..', 'ccwwwcc', '.cwwwc.', '..ccc..', '.cc.cc.'),
  flame: lift(2, 6, '..a..', '.aa..', '.aca.', 'aacca', 'acwca', '.aca.', '..t..', '..t..'),
  bolt: lift(3, 6, '...aa', '..aa.', '.aac.', 'aacc.', '..aa.', '.aa..', '.a...'),
  ice: lift(3, 6, '..w...', '.wwa..', '.waa.w', 'wwaaww', 'waaaab', 'waaabb', '.aabb.'),
  wave: lift(5, 5, '..aaa.', '.awwaa', 'aw..aa', 'a....a', 'aa..aa', 'aaaaab', '.bbbbb'),
  smoke: lift(5, 4, '..aaa..', '.awwaa.', 'awwaaaa', 'aaaaabb', '.abbbb.'),
  bomb: lift(3, 5, '....c.', '...t..', '..aa..', '.awaa.', 'awaaab', 'aaaaab', '.abbb.'),
  mushroom: lift(3, 4, '..aaa..', '.awaaa.', 'aaaawab', 'aaaaaab', '..www..', '..wws..'),
  flower: lift(2, 5, '.a.a.', 'aacaa', '.aca.', '..t..', '.gg..', '..gg.', '..g..'),
  note: lift(6, 4, '..aaaaa', '..abbba', '..a...a', '..a...a', 'aaa.aaa', 'aaa.aaa'),
  card: lift(3, 5, 'wwwww', 'waaaw', 'wwaww', 'waaaw', 'wwaww', 'wwwww'),
  coin: lift(5, 3, '.ccc..', 'caaac.', 'cawac.', 'caaab.', '.cbb..'),
  potion: lift(2, 5, '.tt..', '.ww..', '.ww..', 'waaaw', 'awaab', 'aaabb', '.bbb.'),
  boots: lift(3, 4, '.aaa..', '.acb..', '.aab..', 'aaaaab', 'cccccc'),
  ring: lift(3, 5, '..ww..', '..ww..', '.accb.', 'a....b', 'a....b', '.aabb.'),
  turret: lift(3, 4, '.aaaa.', 'saacab', '.aaab.', '..kk..', '.k..k.', 'k....k'),
  eye: lift(5, 3, '..aaa..', '.awwwa.', 'awwkkwa', '.awwwb.', '..bbb..'),
  bird: lift(4, 4, 'aa...aa', '.aa.aa.', '.aacaa.', '..aaa..', '...b...'),
  butterfly: lift(3, 4, 'aa...aa', 'awa.awa', 'aaakaaa', '.aakaa.', '.ab.ba.'),
  gem: lift(4, 4, '..aa..', '.awab.', 'awaabb', 'aaaabb', '.aabb.', '..ab..'),
  wire: lift(5, 2, 'c.....', 'aa....', 'awssss', 'aa....', 'c.....'),
  net: lift(4, 4, 'a.a.a.', '.a.a.a', 'a.c.a.', '.a.a.a', 'a.a.a.'),
  cross: lift(3, 5, '..ww..', '..ww..', 'wwaaww', 'wwaaww', '..ww..', '..ww..'),
  board: lift(4, 5, '..cc..', 'tttttt', 'twwwwt', 'twsswt', 'twwwwt', 'twsswt', 'tttttt'),
  map: lift(6, 3, 't.....t', 'twwgwwt', 'twgwcwt', 'twwgwwt', 'twcwwwt', 't.....t'),
  flag: swing(
    5,
    8,
    '.aaaat',
    'aaaaat',
    'aaccat',
    'aaaaat',
    '.aaaat',
    '.....t',
    '.....t',
    '.....t',
    '.....t',
    '.....t',
  ),
  hourglass: lift(3, 5, '.cccc.', '.waaw.', '..aw..', '..wa..', '.waaw.', '.cccc.'),
  gift: lift(5, 4, '.c..c.', '..cc..', 'aaccab', 'cccccc', 'aaccab', 'aaccab'),
} as const satisfies Record<string, Drawn>

/** A thing in its colours. The shape is a drawing here, one that only this game has, or a real picture. */
export type Thing = readonly [
  shape: keyof typeof THINGS | Drawn | Picture,
  main: string,
  trim: string,
]

const METAL = {
  w: '#eef3f7',
  s: '#9aa8b6',
  k: '#39404d',
  t: '#8a5f3c',
  g: '#4c9a5b',
}

export const thing = ([shape, main, trim]: Thing) => ({
  shape: typeof shape === 'string' ? (THINGS[shape] as Drawn) : shape,
  fills: { a: main, b: `color-mix(in oklab, ${main} 68%, black)`, c: trim, ...METAL },
})
