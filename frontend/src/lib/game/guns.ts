// Riot's VALORANT Public Content Catalog, release 13.11.
type GunClass = 'sniper' | 'heavy' | 'rifle' | 'smg' | 'shotgun' | 'pistol'

type GunFacts = {
  cls: GunClass
  price: number
  rounds: number
  rate: number
  walls: 'thin' | 'medium' | 'thick'
  zoom?: number
}

export const GUNS: Record<string, GunFacts> = {
  odin: {
    cls: 'heavy',
    price: 3200,
    rounds: 100,
    rate: 12,
    walls: 'thick',
    zoom: 1.15,
  },
  ares: {
    cls: 'heavy',
    price: 1600,
    rounds: 50,
    rate: 13,
    walls: 'thick',
    zoom: 1.15,
  },
  vandal: {
    cls: 'rifle',
    price: 2900,
    rounds: 25,
    rate: 9.75,
    walls: 'medium',
    zoom: 1.25,
  },
  warden: {
    cls: 'rifle',
    price: 2900,
    rounds: 18,
    rate: 7,
    walls: 'thick',
    zoom: 2,
  },
  bulldog: {
    cls: 'rifle',
    price: 2050,
    rounds: 24,
    rate: 10,
    walls: 'medium',
    zoom: 1.25,
  },
  phantom: {
    cls: 'rifle',
    price: 2900,
    rounds: 30,
    rate: 11,
    walls: 'medium',
    zoom: 1.25,
  },
  judge: {
    cls: 'shotgun',
    price: 1850,
    rounds: 5,
    rate: 3.5,
    walls: 'thin',
  },
  bucky: {
    cls: 'shotgun',
    price: 850,
    rounds: 5,
    rate: 1.1,
    walls: 'thin',
  },
  frenzy: {
    cls: 'pistol',
    price: 450,
    rounds: 15,
    rate: 10,
    walls: 'thin',
  },
  classic: {
    cls: 'pistol',
    price: 0,
    rounds: 12,
    rate: 6.75,
    walls: 'thin',
  },
  bandit: {
    cls: 'pistol',
    price: 600,
    rounds: 8,
    rate: 5.1,
    walls: 'medium',
  },
  ghost: {
    cls: 'pistol',
    price: 500,
    rounds: 13,
    rate: 6.75,
    walls: 'medium',
  },
  sheriff: {
    cls: 'pistol',
    price: 800,
    rounds: 6,
    rate: 4,
    walls: 'thick',
  },
  shorty: {
    cls: 'shotgun',
    price: 300,
    rounds: 2,
    rate: 3,
    walls: 'thin',
  },
  operator: {
    cls: 'sniper',
    price: 4700,
    rounds: 5,
    rate: 0.6,
    walls: 'thick',
    zoom: 2.5,
  },
  guardian: {
    cls: 'rifle',
    price: 2250,
    rounds: 12,
    rate: 5.25,
    walls: 'thick',
    zoom: 1.5,
  },
  outlaw: {
    cls: 'sniper',
    price: 2400,
    rounds: 2,
    rate: 2.75,
    walls: 'thick',
    zoom: 3.5,
  },
  marshal: {
    cls: 'sniper',
    price: 950,
    rounds: 5,
    rate: 1.5,
    walls: 'medium',
    zoom: 3.5,
  },
  spectre: {
    cls: 'smg',
    price: 1600,
    rounds: 30,
    rate: 13.33,
    walls: 'thin',
    zoom: 1.15,
  },
  stinger: {
    cls: 'smg',
    price: 1100,
    rounds: 20,
    rate: 16,
    walls: 'thin',
    zoom: 1.15,
  },
}

// metres; none: unlimited
const REACH: Partial<Record<GunClass, number>> = { shotgun: 15, smg: 30, pistol: 30 }

export const gunReach = (gun: string) => REACH[GUNS[gun]?.cls] ?? Infinity
