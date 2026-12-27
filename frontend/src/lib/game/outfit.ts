import { type Outfit, outfit, type Style } from '@/lib/app/hats'
import type { Thing } from '@/lib/app/things'
import type { PageName } from '@/lib/nav/nav'
import { agentKey, capitalise, mapTitle } from '@/lib/text/format'
import { GUN_ART } from './gun-art'
import { type Role, roleOf } from './val-assets'

/** What each agent is known by. */
const AGENT: Record<string, Style> = {
  astra: ['halo', 'star', '#7a4fd0', '#f0c24b'],
  breach: ['mohawk', 'fist', '#8a6a4a', '#e8913a', '#c4562a'],
  brimstone: ['cap', 'smoke', '#c96f2e', '#4a5160'],
  chamber: ['tuft', 'pistol', '#4a5478', '#d8a63a', '#4a3a30'],
  clove: ['tuft', 'butterfly', '#b85fc4', '#8fe0d8', '#ef9fd8'],
  cypher: ['brim', 'eye', '#9fadb8', '#4a9ad6'],
  deadlock: ['braids', 'net', '#4a6a8a', '#dfe8ee', '#e6e8ee'],
  fade: ['tuft', 'eye', '#4f5670', '#d9434e', '#3a3f50'],
  gekko: ['mohawk', 'bird', '#4c9a5b', '#e6f07a', '#9be15d'],
  harbor: ['crown', 'wave', '#2f8f9d', '#d8a63a'],
  iso: ['tuft', 'gem', '#6d5bd0', '#b79bff', '#3a3a58'],
  jett: ['tuft', 'dagger', '#4a9ad6', '#dfe8ee', '#b4c8da'],
  kayo: ['helmet', 'dagger', '#7c8694', '#3bb0ee'],
  killjoy: ['beanie', 'turret', '#e0b82e', '#f3f7fa', '#4f8a5f'],
  neon: ['buns', 'bolt', '#3f63e0', '#f3dd4b', '#3a4ac0'],
  omen: ['hood', 'orb', '#5057a0', '#8fd8ff'],
  phoenix: ['mohawk', 'flame', '#d8d2c8', '#f0803c', '#8a5a34'],
  raze: ['headset', 'launcher', '#e8913a', '#4a5160'],
  reyna: ['tuft', 'eye', '#8f3fc0', '#e07ae0', '#4a2f5a'],
  sage: ['tuft', 'ice', '#4fc9b0', '#e6f5f0', '#2f3a4a'],
  skye: ['braids', 'bird', '#4c9a5b', '#e8b04a', '#c4562a'],
  sova: ['hood', 'bow', '#4a78b8', '#e8c25a'],
  tejo: ['cap', 'launcher', '#8a7f5a', '#e07a3a'],
  viper: ['hood', 'smoke', '#3f8f5b', '#8fe05a'],
  vyse: ['helmet', 'flower', '#8a8fa8', '#a04fd0'],
  waylay: ['tuft', 'star', '#d878a8', '#f5e06a', '#f0a8d0'],
  yoru: ['mohawk', 'star', '#3558c8', '#8fb0ff'],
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

const KINDS: [Thing[0], string][] = [
  [
    'smoke',
    'sky-smoke dark-cover nebula-dissipate poison-cloud toxic-screen cloudburst cyber-cage ruse cove from-the-shadows',
  ],
  ['star', 'fakeout curveball flashpoint flash-drive blindside leer dizzy paranoia stars'],
  ['flame', 'incendiary hot-hands blaze nanoswarm mosh-pit rolling-thunder'],
  ['potion', "snake-bite viper's-pit devour stim-beacon meddle"],
  ['bomb', 'paint-shells aftershock frag-ment blast-pack fault-line armageddon guided-salvo'],
  ['ice', 'barrier-orb barrier-mesh slow-orb'],
  ['wave', 'high-tide cascade reckoning fast-lane saturate'],
  ['wire', 'trapwire alarmbot sonic-sensor trademark razorvine shear'],
  [
    'eye',
    'recon-bolt haunt owl-drone spycam stealth-drone boom-bot trailblazer nightfall neural-theft seize',
  ],
  ['cross', 'healing-orb regrowth resurrection pick-me-up not-dead-yet'],
  [
    'boots',
    'tailwind updraft high-gear gatecrash light-speed refract rendezvous shrouded-step dimensional-drift',
  ],
  ['bow', "shock-bolt hunter's-fury"],
  ['launcher', 'showstopper special-delivery orbital-strike'],
  ['net', 'gravnet annihilation gravity-well'],
  ['turret', 'turret lockdown'],
  ['bolt', 'null-cmd relay-bolt nova-pulse convergent-paths'],
  ['dagger', 'zero-point'],
  ['shield', 'contingency'],
  ['gem', 'double-tap kill-contract'],
  ['flower', 'arc-rose steel-garden'],
  ['pistol', 'headhunter'],
  ['bird', 'seekers wingman thrash guiding-light prowler'],
]

const PAGE: Record<PageName | 'start', Style | undefined> = {
  start: undefined,
  operator: ['headset', 'sniper', '#4f6a8a', '#23c4b0'],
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

const GUN_METAL = '#8a95a5'

export type Picked = { map?: string; agent?: string; ability?: string; weapon?: string }

/** He comes as the picked agent, else for the map, with the picked gun or ability in his hand. */
export function forPick({ map, agent, ability, weapon }: Picked): Outfit | undefined {
  const role = agent && roleOf(agent)
  const as = agent ? (AGENT[agentKey(agent)] ?? (role && ROLE[role])) : map && MAP[map]
  const held = ability
    ? (KINDS.find(([, names]) => names.split(' ').includes(ability))?.[0] ?? 'orb')
    : weapon && (GUN_ART[weapon] ?? (weapon === 'melee' ? 'dagger' : 'rifle'))
  if (!as && !held) return undefined
  const who = agent ? `Dressed as ${capitalise(agent)}` : map ? `Dressed for ${mapTitle(map)}` : ''
  const what = weapon ? `the ${capitalise(weapon)}` : ability?.replaceAll('-', ' ')
  const tip = [who, what && (who ? `with ${what}` : `Trying out ${what}`)]
    .filter(Boolean)
    .join(', ')
  const [hat, own, ...colours] = as || STEEL
  const wear = outfit([hat, held || own, ...colours], tip)
  return weapon ? { ...wear, thing: [wear.thing[0], GUN_METAL, wear.scarf] } : wear
}

export const forPage = (page?: PageName | 'start'): Outfit | undefined => {
  const style = page && PAGE[page]
  return style && outfit(style)
}
