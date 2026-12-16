import { Weapon } from '@/api/generated'

export type PageSearch = {
  window?: string
  vs?: string
  solo?: boolean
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
  window: (v) =>
    (typeof v === 'string' || typeof v === 'number') && String(v) ? String(v) : undefined,
  vs: text,
  solo: (v) => (v === true || v === 'true' ? true : undefined),
  against: text,
  map: text,
  side: (v) => (v === 'attacker' || v === 'defender' ? v : undefined),
  player: text,
  agent: text,
  ability: text,
  weapon: (v) =>
    typeof v === 'string' && Object.hasOwn(Weapon, v) && v !== 'operator'
      ? (v as Weapon)
      : undefined,
}

export const pageSearch =
  <K extends keyof PageSearch>(...keys: K[]) =>
  (raw: Record<string, unknown>) =>
    Object.fromEntries(keys.map((k) => [k, READ[k](raw[k])])) as Pick<PageSearch, K>

export const dropTeam = ({ team: _team, ...rest }: Record<string, unknown>) => rest

const VERSUS_PAGES: readonly (string | undefined)[] = [undefined, 'matchup', 'veto', 'report']

export const renameOpponent = (
  page: string | undefined,
  { opponent, ...rest }: Record<string, unknown>,
) =>
  typeof opponent === 'string' && opponent && rest.vs === undefined && VERSUS_PAGES.includes(page)
    ? { ...rest, vs: opponent }
    : rest
