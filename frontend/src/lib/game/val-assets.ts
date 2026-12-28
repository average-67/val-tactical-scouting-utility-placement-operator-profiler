import { agentKey } from '@/lib/text/format'

export const ABILITIES = new Set(
  "aftershock alarmbot annihilation barrier-mesh barrier-orb blast-pack blaze blindside boom-bot cascade cloudburst contingency cove curveball cyber-cage dark-cover devour dimensional-drift dizzy double-tap fakeout fast-lane fault-line flash-drive flashpoint frag-ment from-the-shadows gatecrash gravity-well gravnet guiding-light haunt headhunter healing-orb high-gear high-tide hot-hands hunter's-fury incendiary kill-contract leer lockdown meddle mosh-pit nanoswarm nebula-dissipate neural-theft nightfall not-dead-yet nova-pulse null-cmd orbital-strike owl-drone paint-shells paranoia pick-me-up poison-cloud prowler reckoning recon-bolt regrowth relay-bolt rendezvous resurrection rolling-thunder ruse seekers seize shock-bolt showstopper shrouded-step sky-smoke slow-orb snake-bite sonic-sensor spycam stim-beacon tailwind thrash toxic-screen trademark trailblazer trapwire turret undercut updraft viper's-pit wingman zero-point guided-salvo special-delivery armageddon stealth-drone shear arc-rose razorvine steel-garden refract saturate light-speed convergent-paths stars".split(
    ' ',
  ),
)

export const AGENTS = new Set(
  'astra breach brimstone chamber clove cypher deadlock fade gekko harbor iso jett kayo killjoy neon omen phoenix raze reyna sage skye sova viper yoru tejo vyse waylay'.split(
    ' ',
  ),
)

export const MAPS = new Set(
  'ascent bind breeze fracture haven icebox lotus pearl split sunset abyss corrode summit'.split(
    ' ',
  ),
)

export type Role = 'duelist' | 'initiator' | 'controller' | 'sentinel'

const ROLES: Record<Role, string> = {
  duelist: 'hush iso jett neon phoenix raze reyna waylay yoru',
  initiator: 'breach fade gekko kayo skye sova tejo',
  controller: 'astra brimstone clove harbor miks omen viper',
  sentinel: 'chamber cypher deadlock killjoy sage veto vyse',
}

export const roleOf = (agent: string): Role | undefined =>
  (Object.keys(ROLES) as Role[]).find((r) => ROLES[r].split(' ').includes(agentKey(agent)))

export const ROLE_NAME: Record<Role, string> = {
  duelist: 'Duelist',
  initiator: 'Initiator',
  controller: 'Controller',
  sentinel: 'Sentinel',
}

export const portrait = (agent: string) => `/val/portrait/${agentKey(agent)}.webp`

export const abilityIcon = (ability: string) => `/val/ability/${ability}.webp`

export const roleIcon = (role: Role) => `/val/agent/role-${role}.webp`

export const MapImageKind = { list: 'list', map: 'map' } as const
export type MapImageKind = (typeof MapImageKind)[keyof typeof MapImageKind]

export const mapImage = (map: string, kind: MapImageKind = MapImageKind.map) =>
  `/val/map/${kind === MapImageKind.list ? 'list-' : ''}${map}.webp`

export const weaponImage = (weapon: string) => `/val/weapon/${weapon}.webp`

export const agentImage = (agent: string) => `/val/agent/${agentKey(agent)}.webp`

// image height at 512 px wide
export const WEAPON_H = {
  operator: 104,
  outlaw: 109,
  marshal: 89,
  odin: 139,
  judge: 150,
  vandal: 153,
  phantom: 118,
  classic: 360,
  ghost: 162,
  sheriff: 254,
  frenzy: 382,
  shorty: 152,
  spectre: 179,
  stinger: 193,
  bulldog: 155,
  guardian: 105,
  warden: 137,
  bandit: 306,
  bucky: 96,
  ares: 101,
  melee: 215,
} as const

export type GunName = keyof typeof WEAPON_H

export const hasWeaponImage = (w: string): w is GunName => Object.hasOwn(WEAPON_H, w)
