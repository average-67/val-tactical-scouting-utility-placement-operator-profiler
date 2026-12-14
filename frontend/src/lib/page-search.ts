import { Weapon } from '@/api/generated'

export type PageSearch = {
  window?: string
  opponent?: string
  against?: string
  map?: string
  side?: 'attacker' | 'defender'
  player?: string
  agent?: string
  ability?: string
  weapon?: Weapon
}

const text = (v: unknown) => (typeof v === 'string' ? v : undefined)

const READ: { [K in keyof PageSearch]-?: (v: unknown) => PageSearch[K] } = {
  window: (v) => ((typeof v === 'string' || typeof v === 'number') && String(v) ? String(v) : undefined),
  opponent: text,
  against: text,
  map: text,
  side: (v) => (v === 'attacker' || v === 'defender' ? v : undefined),
  player: text,
  agent: text,
  ability: text,
  weapon: (v) => (typeof v === 'string' && Object.hasOwn(Weapon, v) && v !== 'operator' ? (v as Weapon) : undefined),
}

export const pageSearch =
  <K extends keyof PageSearch>(...keys: K[]) =>
  (raw: Record<string, unknown>) =>
    Object.fromEntries(keys.map((k) => [k, READ[k](raw[k])])) as Pick<PageSearch, K>

export const dropTeam = ({ team: _team, ...rest }: Record<string, unknown>) => rest
