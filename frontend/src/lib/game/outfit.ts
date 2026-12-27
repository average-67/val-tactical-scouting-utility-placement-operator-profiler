import { type Outfit, outfit, type Style } from '@/lib/app/hats'
import type { Picture } from '@/lib/app/things'
import type { PageName } from '@/lib/nav/nav'
import { agentKey, capitalise, mapTitle } from '@/lib/text/format'
import { abilityIcon, hasWeaponImage, type Role, roleOf, WEAPON_H, weaponImage } from './val-assets'

/** What each agent is known by. */
const AGENT: Record<string, Style> = {
  astra: ['halo', 'star', '#7a4fd0', '#f0c24b', { on: ['paint', 'orbs'] }],
  breach: [
    'mohawk',
    'fist',
    '#8a6a4a',
    '#e8913a',
    { on: ['beard'], hair: '#c4562a', arms: '#e8913a' },
  ],
  brimstone: ['cap', 'smoke', '#c96f2e', '#4a5160', { on: ['beard', 'pack'], hair: '#8a7a6a' }],
  chamber: ['tuft', 'pistol', '#4a5478', '#d8a63a', { on: ['glasses', 'tache'], hair: '#4a3a30' }],
  clove: ['tuft', 'butterfly', '#b85fc4', '#8fe0d8', { on: ['odd', 'paint'], hair: '#ef9fd8' }],
  cypher: ['brim', 'eye', '#9fadb8', '#4a9ad6', { on: ['glow', 'mask', 'cape'] }],
  deadlock: [
    'braids',
    'net',
    '#4a6a8a',
    '#dfe8ee',
    { on: ['mane', 'paint'], hair: '#e6e8ee', arms: '#8fa0b4' },
  ],
  fade: ['tuft', 'eye', '#4f5670', '#d9434e', { on: ['odd', 'aura'], hair: '#3a3f50' }],
  gekko: ['mohawk', 'bird', '#4c9a5b', '#e6f07a', { on: ['paint', 'pack'], hair: '#9be15d' }],
  harbor: ['crown', 'wave', '#2f8f9d', '#d8a63a', { on: ['beard', 'gem'], hair: '#3a2f2a' }],
  iso: ['tuft', 'gem', '#6d5bd0', '#b79bff', { on: ['glow', 'orbs'], hair: '#3a3a58' }],
  jett: ['tuft', 'dagger', '#4a9ad6', '#dfe8ee', { on: ['paint', 'aura'], hair: '#b4c8da' }],
  kayo: [
    'helmet',
    'dagger',
    '#7c8694',
    '#3bb0ee',
    { on: ['visor', 'pack'], skin: '#8f9cac', arms: '#7c8694' },
  ],
  killjoy: ['beanie', 'turret', '#e0b82e', '#f3f7fa', { on: ['glasses', 'pack'], hair: '#4f8a5f' }],
  neon: ['buns', 'bolt', '#3f63e0', '#f3dd4b', { on: ['glow', 'aura'], hair: '#3a4ac0' }],
  omen: [
    'hood',
    'orb',
    '#5057a0',
    '#8fd8ff',
    { on: ['slits', 'cape'], skin: '#363c66', arms: '#5057a0' },
  ],
  phoenix: ['mohawk', 'flame', '#d8d2c8', '#f0803c', { on: ['shades', 'aura'], hair: '#8a5a34' }],
  raze: ['headset', 'launcher', '#e8913a', '#4a5160', { on: ['paint', 'pack'] }],
  reyna: ['tuft', 'eye', '#8f3fc0', '#e07ae0', { on: ['glow', 'mane', 'belly'], hair: '#4a2f5a' }],
  sage: ['tuft', 'ice', '#4fc9b0', '#e6f5f0', { on: ['mane', 'gem'], hair: '#2f3a4a' }],
  skye: ['braids', 'bird', '#4c9a5b', '#e8b04a', { on: ['mane', 'leaves'], hair: '#c4562a' }],
  sova: ['hood', 'bow', '#4a78b8', '#6fd0ff', { on: ['odd', 'cape', 'quiver'], hair: '#e0c078' }],
  tejo: ['cap', 'launcher', '#8a7f5a', '#e07a3a', { on: ['glasses', 'beard'], hair: '#8f949c' }],
  viper: [
    'tuft',
    'smoke',
    '#3f8f5b',
    '#8fe05a',
    { on: ['filters', 'glow', 'mane'], hair: '#2f3a34' },
  ],
  vyse: ['helmet', 'flower', '#8a8fa8', '#a04fd0', { on: ['plate', 'spikes'] }],
  waylay: ['tuft', 'star', '#d878a8', '#f5e06a', { on: ['glow', 'mane', 'aura'], hair: '#f0a8d0' }],
  yoru: ['mohawk', 'star', '#3558c8', '#8fb0ff', { on: ['glow', 'hilt'] }],
}

// agents newer than this list
const ROLE: Record<Role, Style> = {
  duelist: ['mohawk', 'pistol', '#b8433a', '#f0c24b'],
  initiator: ['ranger', 'eye', '#4c9a5b', '#f0c24b'],
  controller: ['wizard', 'smoke', '#5a62d6', '#f0c24b'],
  sentinel: ['helmet', 'shield', '#7a8694', '#23c4b0'],
}

const MAP: Record<string, Style> = {
  abyss: ['hardhat', 'lantern', '#6f7a88', '#f0c24b'],
  ascent: ['brim', 'bird', '#c9a45a', '#d9434e'],
  bind: ['brim', 'ring', '#b8844a', '#5fd0e8'],
  breeze: ['brim', 'wave', '#d8b45a', '#23c4b0'],
  corrode: ['hardhat', 'potion', '#c4622e', '#b8e04a'],
  fracture: ['hardhat', 'bolt', '#d8a02e', '#5aa9e6'],
  haven: ['flowers', 'lantern', '#a8433a', '#f0c24b'],
  icebox: ['fur', 'ice', '#5a7fb0', '#e9dcc8'],
  lotus: ['flowers', 'flower', '#3f9a7b', '#ef6fa0'],
  pearl: ['helmet', 'trident', '#3f8fa8', '#d8b45a'],
  split: ['headset', 'katana', '#4a5a7f', '#ef6fa0'],
  summit: ['beanie', 'flag', '#3b8cee', '#f3f7fa'],
  sunset: ['cap', 'note', '#e8743a', '#8b5cf6'],
}

/** Whose ability it is: with nobody picked, that agent comes to show it. */
const OWNS: Record<string, string> = {
  astra: 'gravity-well nebula-dissipate nova-pulse stars',
  breach: 'aftershock fault-line flashpoint rolling-thunder',
  brimstone: 'incendiary orbital-strike sky-smoke stim-beacon',
  chamber: 'headhunter rendezvous trademark',
  clove: 'meddle not-dead-yet pick-me-up ruse',
  cypher: 'cyber-cage neural-theft spycam trapwire',
  deadlock: 'annihilation barrier-mesh gravnet sonic-sensor',
  fade: 'haunt nightfall prowler seize',
  gekko: 'dizzy mosh-pit thrash wingman',
  harbor: 'cascade cove high-tide reckoning',
  iso: 'contingency double-tap kill-contract undercut',
  jett: 'cloudburst tailwind updraft',
  kayo: 'flash-drive frag-ment null-cmd zero-point',
  killjoy: 'alarmbot lockdown nanoswarm turret',
  neon: 'fast-lane high-gear relay-bolt',
  omen: 'dark-cover from-the-shadows paranoia shrouded-step',
  phoenix: 'blaze curveball hot-hands',
  raze: 'blast-pack boom-bot paint-shells showstopper',
  reyna: 'devour leer',
  sage: 'barrier-orb healing-orb resurrection slow-orb',
  skye: 'guiding-light regrowth seekers trailblazer',
  sova: "hunter's-fury owl-drone recon-bolt shock-bolt",
  tejo: 'armageddon guided-salvo special-delivery stealth-drone',
  viper: "poison-cloud snake-bite toxic-screen viper's-pit",
  vyse: 'arc-rose razorvine shear steel-garden',
  waylay: 'convergent-paths light-speed refract saturate',
  yoru: 'blindside dimensional-drift fakeout gatecrash',
}
const ownerOf = (ability: string) =>
  Object.keys(OWNS).find((agent) => OWNS[agent].split(' ').includes(ability))

/** The ability as it looks in the game, in the agent's colour, over his open hand. */
const cast = (ability: string, tint: string): Picture => ({
  src: abilityIcon(ability),
  tall: 1,
  cells: 18,
  at: [0.8, 0.95],
  use: 'lift',
  tint,
})

/** The real guns: how long each is in his hand, and where the grip is. */
const GUNS: Record<string, [cells: number, x: number, y: number]> = {
  classic: [18, 0.85, 0.35],
  shorty: [28, 0.87, 0.35],
  frenzy: [20, 0.8, 0.35],
  ghost: [26, 0.92, 0.35],
  bandit: [19, 0.8, 0.35],
  sheriff: [22, 0.85, 0.35],
  stinger: [30, 0.62, 0.35],
  spectre: [34, 0.72, 0.35],
  bucky: [40, 0.72, 0.35],
  judge: [36, 0.72, 0.35],
  bulldog: [36, 0.53, 0.35],
  guardian: [42, 0.72, 0.35],
  phantom: [40, 0.72, 0.35],
  vandal: [40, 0.7, 0.35],
  warden: [40, 0.72, 0.35],
  marshal: [44, 0.65, 0.35],
  outlaw: [44, 0.72, 0.35],
  operator: [48, 0.72, 0.35],
  ares: [44, 0.66, 0.35],
  odin: [44, 0.85, 0.35],
}
const gun = (weapon: string): Picture | undefined => {
  if (!hasWeaponImage(weapon)) return undefined
  const [cells, x, y] = GUNS[weapon] ?? [24, 0.9, 0.35] // the knife
  const use = weapon === 'melee' ? 'swing' : 'shoot'
  return { src: weaponImage(weapon), tall: WEAPON_H[weapon] / 512, cells, at: [x, y], use }
}

const PAGE: Record<PageName | 'start', Style | undefined> = {
  start: undefined,
  operator: ['headset', gun('operator') ?? 'sniper', '#4f6a8a', '#23c4b0'],
  utility: ['beanie', 'smoke', '#6a5fc4', '#f3f7fa'],
  spots: ['brim', 'map', '#8a6a3f', '#d9434e'],
  players: ['cap', 'flag', '#2f8f9d', '#f0c24b'],
  habits: ['wizard', 'eye', '#5a62d6', '#f0c24b'],
  economy: ['top', 'coin', '#8a7a3a', '#f0c24b'],
  veto: ['brim', 'map', '#8a6a3f', '#5fd08a'],
  matchup: ['crown', 'shield', '#3f6fb8', '#f0c24b'],
  report: ['wizard', 'book', '#5a62d6', '#f0c24b'],
}

const STEEL: Style = ['headset', 'rifle', '#5f6b80', '#ff5c66']

export type Picked = { map?: string; agent?: string; ability?: string; weapon?: string }

/** He comes as the picked agent, else as the one whose ability is picked, else for the map, with the picked gun or ability in his hand. */
export function forPick({ map, agent, ability, weapon }: Picked): Outfit | undefined {
  const who = agent ?? (ability && ownerOf(ability))
  const role = who && roleOf(who)
  const as = who ? (AGENT[agentKey(who)] ?? (role && ROLE[role])) : map && MAP[map]
  if (!as && !weapon) return undefined
  const [hat, own, main, trim, traits] = as || STEEL
  const held = ability ? cast(ability, trim) : weapon && gun(weapon)
  const name = who ? `Dressed as ${capitalise(who)}` : map ? `Dressed for ${mapTitle(map)}` : ''
  const what = weapon ? `the ${capitalise(weapon)}` : ability?.replaceAll('-', ' ')
  const tip = [name, what && (name ? `with ${what}` : `Trying out ${what}`)]
    .filter(Boolean)
    .join(', ')
  return outfit([hat, held || own, main, trim, traits], tip)
}

export const forPage = (page?: PageName | 'start'): Outfit | undefined => {
  const style = page && PAGE[page]
  return style && outfit(style)
}
