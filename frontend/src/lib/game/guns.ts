// Each gun as the game sets it: Riot's VALORANT Public Content Catalog, release 13.11 (price: the
// in-game shop). `bands` are [from metres, head damage, body damage]; a shotgun's are per pellet.
export type GunClass = 'sniper' | 'heavy' | 'rifle' | 'smg' | 'shotgun' | 'pistol'

export type GunFacts = {
  cls: GunClass
  price: number
  rounds: number
  rate: number
  walls: 'thin' | 'medium' | 'thick'
  zoom?: number
  bands: [number, number, number][]
}

export const GUNS: Record<string, GunFacts> = {
  odin: {
    cls: 'heavy',
    price: 3200,
    rounds: 100,
    rate: 12,
    walls: 'thick',
    zoom: 1.15,
    bands: [
      [0, 95, 38],
      [30, 78, 31],
    ],
  },
  ares: {
    cls: 'heavy',
    price: 1600,
    rounds: 50,
    rate: 13,
    walls: 'thick',
    zoom: 1.15,
    bands: [
      [0, 75, 30],
      [30, 70, 28],
    ],
  },
  vandal: {
    cls: 'rifle',
    price: 2900,
    rounds: 25,
    rate: 9.75,
    walls: 'medium',
    zoom: 1.25,
    bands: [[0, 160, 40]],
  },
  warden: {
    cls: 'rifle',
    price: 2900,
    rounds: 18,
    rate: 7,
    walls: 'thick',
    zoom: 2,
    bands: [[0, 200, 50]],
  },
  bulldog: {
    cls: 'rifle',
    price: 2050,
    rounds: 24,
    rate: 10,
    walls: 'medium',
    zoom: 1.25,
    bands: [[0, 116, 35]],
  },
  phantom: {
    cls: 'rifle',
    price: 2900,
    rounds: 30,
    rate: 11,
    walls: 'medium',
    zoom: 1.25,
    bands: [
      [0, 156, 39],
      [20, 140, 35],
    ],
  },
  judge: {
    cls: 'shotgun',
    price: 1850,
    rounds: 5,
    rate: 3.5,
    walls: 'thin',
    bands: [
      [0, 34, 17],
      [10, 20, 10],
      [15, 14, 7],
    ],
  },
  bucky: {
    cls: 'shotgun',
    price: 850,
    rounds: 5,
    rate: 1.1,
    walls: 'thin',
    bands: [
      [0, 34, 17],
      [8, 26, 13],
      [12, 18, 9],
    ],
  },
  frenzy: {
    cls: 'pistol',
    price: 450,
    rounds: 15,
    rate: 10,
    walls: 'thin',
    bands: [
      [0, 78, 26],
      [20, 63, 21],
    ],
  },
  classic: {
    cls: 'pistol',
    price: 0,
    rounds: 12,
    rate: 6.75,
    walls: 'thin',
    bands: [
      [0, 78, 26],
      [30, 66, 22],
    ],
  },
  bandit: {
    cls: 'pistol',
    price: 600,
    rounds: 8,
    rate: 5.1,
    walls: 'medium',
    bands: [
      [0, 152, 39],
      [10, 128, 39],
      [30, 112, 34],
    ],
  },
  ghost: {
    cls: 'pistol',
    price: 500,
    rounds: 13,
    rate: 6.75,
    walls: 'medium',
    bands: [
      [0, 105, 30],
      [30, 88, 25],
    ],
  },
  sheriff: {
    cls: 'pistol',
    price: 800,
    rounds: 6,
    rate: 4,
    walls: 'thick',
    bands: [
      [0, 160, 55],
      [30, 145, 50],
    ],
  },
  shorty: {
    cls: 'shotgun',
    price: 300,
    rounds: 2,
    rate: 3,
    walls: 'thin',
    bands: [
      [0, 22, 11],
      [7, 12, 6],
      [15, 6, 3],
    ],
  },
  operator: {
    cls: 'sniper',
    price: 4700,
    rounds: 5,
    rate: 0.6,
    walls: 'thick',
    zoom: 2.5,
    bands: [[0, 255, 150]],
  },
  guardian: {
    cls: 'rifle',
    price: 2250,
    rounds: 12,
    rate: 5.25,
    walls: 'thick',
    zoom: 1.5,
    bands: [[0, 195, 65]],
  },
  outlaw: {
    cls: 'sniper',
    price: 2400,
    rounds: 2,
    rate: 2.75,
    walls: 'thick',
    zoom: 3.5,
    bands: [[0, 238, 140]],
  },
  marshal: {
    cls: 'sniper',
    price: 950,
    rounds: 5,
    rate: 1.5,
    walls: 'medium',
    zoom: 3.5,
    bands: [[0, 202, 101]],
  },
  spectre: {
    cls: 'smg',
    price: 1600,
    rounds: 30,
    rate: 13.33,
    walls: 'thin',
    zoom: 1.15,
    bands: [
      [0, 78, 26],
      [15, 66, 22],
      [30, 60, 20],
    ],
  },
  stinger: {
    cls: 'smg',
    price: 1100,
    rounds: 20,
    rate: 16,
    walls: 'thin',
    zoom: 1.15,
    bands: [
      [0, 68, 27],
      [15, 57, 23],
    ],
  },
}

// How far a gun is still worth firing, in metres; none: as far as the eye goes.
const REACH: Partial<Record<GunClass, number>> = { shotgun: 15, smg: 30, pistol: 30 }

export const gunReach = (gun: string) => REACH[GUNS[gun]?.cls] ?? Infinity
