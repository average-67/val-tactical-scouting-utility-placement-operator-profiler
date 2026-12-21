// How big an ability is on the map and how it leaves the hand, in metres: the stat tables of
// Riot's VALORANT wiki (wiki.playvalorant.com, read 2026-12-22, "game files" values).
export type AbilitySize = {
  // thrown: flies along the aim, the distance is not recorded. placed: set down within `max` on the
  // aim. path: runs from the caster along the aim for `length`. map: put on the tactical map, so
  // the aim says nothing about where it goes. A thrown one with no entry has no known size.
  how: 'thrown' | 'placed' | 'path' | 'map'
  radius?: number
  length?: number
  width?: number
  max?: number
  // goes through walls
  pierces?: boolean
}

export const ABILITY_SIZES: Record<string, AbilitySize> = {
  // smokes
  'poison-cloud': { how: 'thrown', radius: 4.5 },
  cloudburst: { how: 'thrown', radius: 3.35 },
  'cyber-cage': { how: 'thrown', radius: 3.72 },
  'dark-cover': { how: 'map' }, // aimed, but the caster sets the distance, up to 80 m
  cove: { how: 'map' },
  'sky-smoke': { how: 'map' },
  ruse: { how: 'map' },
  stars: { how: 'map' },
  'nebula-dissipate': { how: 'map' },
  'nova-pulse': { how: 'map' },
  'gravity-well': { how: 'map' },
  // walls
  'toxic-screen': { how: 'path', length: 60, width: 1, pierces: true },
  'high-tide': { how: 'path', length: 60, width: 1, pierces: true },
  blaze: { how: 'path', length: 21, width: 1 },
  'fast-lane': { how: 'path', length: 45, width: 3.5 },
  cascade: { how: 'path', length: 35, width: 9.75, pierces: true },
  'barrier-orb': { how: 'placed', max: 15, width: 10.4 },
  shear: { how: 'placed', max: 15, width: 12 },
  'barrier-mesh': { how: 'thrown', radius: 10 },
  // traps and gear
  trapwire: { how: 'placed', max: 20 },
  spycam: { how: 'placed', max: 20 },
  'arc-rose': { how: 'placed', max: 20 },
  'sonic-sensor': { how: 'placed', max: 14 },
  alarmbot: { how: 'placed', max: 10, radius: 5.5 },
  turret: { how: 'placed', max: 4.5 },
  trademark: { how: 'placed', max: 12, radius: 10 },
  // fire, grenades and slows
  nanoswarm: { how: 'thrown', radius: 4.5 },
  'snake-bite': { how: 'thrown', radius: 4.5 },
  incendiary: { how: 'thrown', radius: 4.5 },
  'hot-hands': { how: 'thrown', radius: 4.5 },
  'mosh-pit': { how: 'thrown', radius: 6.2 },
  razorvine: { how: 'thrown', radius: 6.25 },
  'frag-ment': { how: 'thrown', radius: 4 },
  'shock-bolt': { how: 'thrown', radius: 4 },
  'paint-shells': { how: 'thrown', radius: 5.5 },
  'special-delivery': { how: 'thrown', radius: 5.25 },
  'relay-bolt': { how: 'thrown', radius: 5 },
  seize: { how: 'thrown', radius: 6.58 },
  gravnet: { how: 'thrown', radius: 6.5 },
  meddle: { how: 'thrown', radius: 4 },
  'guided-salvo': { how: 'map' },
  armageddon: { how: 'map' },
  'orbital-strike': { how: 'map' },
  aftershock: { how: 'path', length: 35, width: 6, pierces: true },
  // flashes
  paranoia: { how: 'path', length: 25, width: 8.6, pierces: true },
}
