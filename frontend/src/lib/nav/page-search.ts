import { Side, VetoWho } from '@/api/generated'
import type { First } from '@/lib/veto/room'
import type { PageName } from './nav'

export type PageSearch = {
  window?: string
  vs?: string
  against?: string
  map?: string
  side?: Side
  player?: string
  agent?: string
  ability?: string
  gone?: string
  chosen?: string
  /** who bans first in the veto, when it is not the team itself */
  first?: First
  weapon?: string
  /** the past series to call */
  series?: string
  show?: string
  when?: string
  kind?: string
  who?: string
  buy?: string
  spike?: string
  duels?: string
  use?: string
  match?: string
  matchOn?: string
  round?: string
  /** on Match: what we called instead of what happened */
  tab?: 'calls'
  matchVs?: string
  matchMap?: string
  matchAgent?: string
  money?: string
  moneyMap?: string
  moneySide?: string
  moneyLeague?: string
  rounds?: string
}

export const parseSide = (v: unknown) =>
  typeof v === 'string' && Object.hasOwn(Side, v) ? (v as Side) : undefined

const text = (v: unknown) =>
  typeof v === 'string' || typeof v === 'number' ? String(v) : undefined

const READ: { [K in keyof PageSearch]-?: (v: unknown) => PageSearch[K] } = {
  window: (v) => text(v) || 'all',
  vs: text,
  against: text,
  map: text,
  side: parseSide,
  player: text,
  agent: text,
  ability: text,
  gone: text,
  chosen: text,
  first: (v) => (v === VetoWho.opponent ? v : undefined),
  weapon: text,
  series: text,
  show: text,
  when: text,
  kind: text,
  who: text,
  buy: text,
  spike: text,
  duels: text,
  use: text,
  match: text,
  matchOn: text,
  round: text,
  tab: (v) => (v === 'calls' ? v : undefined),
  matchVs: text,
  matchMap: text,
  matchAgent: text,
  money: text,
  moneyMap: text,
  moneySide: text,
  moneyLeague: text,
  rounds: text,
}

export const pageSearch =
  <K extends keyof PageSearch>(...keys: K[]) =>
  (raw: Record<string, unknown>) =>
    Object.fromEntries(keys.map((k) => [k, READ[k](raw[k])])) as Pick<PageSearch, K>

const MATCHES = ['matchVs', 'matchMap', 'matchAgent'] as const

export const PAGE_KEYS = {
  start: ['window', 'map', 'side', 'vs'],
  operator: [
    'window',
    'map',
    'side',
    'against',
    'weapon',
    'agent',
    'player',
    'show',
    'when',
    'who',
    'buy',
  ],
  utility: [
    'window',
    'map',
    'side',
    'against',
    'agent',
    'player',
    'ability',
    'show',
    'when',
    'kind',
    'use',
    ...MATCHES,
  ],
  spots: ['window', 'map', 'side', 'agent', 'player', 'ability'],
  players: ['window', 'map', 'player', 'agent', 'use'],
  habits: ['window', 'map', 'side', 'spike', 'chosen'],
  economy: ['window', 'money', 'moneyMap', 'moneySide', 'moneyLeague', 'rounds'],
  maps: ['window', 'chosen'],
  matchup: [
    'window',
    'vs',
    'gone',
    'first',
    'side',
    'show',
    'duels',
    'who',
    'use',
    'matchMap',
    'matchAgent',
  ],
  forecast: ['vs', 'series', 'map'],
  report: ['window', 'vs'],
  match: ['window', 'match', 'matchOn', 'round', 'tab'],
} as const satisfies Record<PageName | 'start', readonly (keyof PageSearch)[]>

export const searchFor = (page: PageName | 'start' | undefined, raw: Record<string, unknown>) =>
  pageSearch(...(PAGE_KEYS[page ?? 'start'] as readonly (keyof PageSearch)[]))(raw)

export const teamOf = ({ team }: Record<string, unknown>) =>
  typeof team === 'string' && team ? team : undefined

export const dropTeam = ({ team: _team, ...rest }: Record<string, unknown>) => rest

const VERSUS_PAGES: readonly (string | undefined)[] = [undefined, 'matchup', 'report']

export const renameOpponent = (
  page: string | undefined,
  { opponent, ...rest }: Record<string, unknown>,
) =>
  typeof opponent === 'string' && opponent && rest.vs === undefined && VERSUS_PAGES.includes(page)
    ? { ...rest, vs: opponent }
    : rest

export const oldReplay = ({ replay, ...rest }: Record<string, unknown>) =>
  text(replay) ? { ...rest, match: text(replay) } : undefined
