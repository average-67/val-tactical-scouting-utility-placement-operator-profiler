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
  /** who bans first in the veto, when it is not the team itself */
  first?: First
  weapon?: string
  all?: true
  /** the past series to call */
  series?: string
}

export const parseSide = (v: unknown) =>
  typeof v === 'string' && Object.hasOwn(Side, v) ? (v as Side) : undefined

const text = (v: unknown) => (typeof v === 'string' ? v : undefined)

const READ: { [K in keyof PageSearch]-?: (v: unknown) => PageSearch[K] } = {
  window: (v) =>
    (typeof v === 'string' || typeof v === 'number') && String(v) ? String(v) : 'all',
  vs: text,
  against: text,
  map: text,
  side: parseSide,
  player: text,
  agent: text,
  ability: text,
  gone: text,
  first: (v) => (v === VetoWho.opponent ? v : undefined),
  weapon: text,
  all: (v) => (v === true || v === 'true' ? true : undefined),
  series: text,
}

export const pageSearch =
  <K extends keyof PageSearch>(...keys: K[]) =>
  (raw: Record<string, unknown>) =>
    Object.fromEntries(keys.map((k) => [k, READ[k](raw[k])])) as Pick<PageSearch, K>

export const PAGE_KEYS = {
  start: ['window', 'map', 'side', 'vs'],
  operator: ['window', 'map', 'side', 'against', 'weapon', 'agent', 'player', 'all'],
  utility: ['window', 'map', 'side', 'against', 'agent', 'player', 'ability'],
  spots: ['window', 'map', 'side', 'agent', 'player', 'ability'],
  players: ['window', 'map', 'player', 'agent'],
  habits: ['window', 'map', 'side'],
  economy: ['window'],
  veto: ['window', 'vs', 'gone', 'first'],
  matchup: ['window', 'vs'],
  forecast: ['vs', 'series', 'map'],
  report: ['window', 'vs'],
} as const satisfies Record<PageName | 'start', readonly (keyof PageSearch)[]>

export const searchFor = (page: PageName | undefined, raw: Record<string, unknown>) =>
  pageSearch(...(PAGE_KEYS[page ?? 'start'] as readonly (keyof PageSearch)[]))(raw)

export const teamOf = ({ team }: Record<string, unknown>) =>
  typeof team === 'string' && team ? team : undefined

export const dropTeam = ({ team: _team, ...rest }: Record<string, unknown>) => rest

const VERSUS_PAGES: readonly (string | undefined)[] = [undefined, 'matchup', 'veto', 'report']

export const renameOpponent = (
  page: string | undefined,
  { opponent, ...rest }: Record<string, unknown>,
) =>
  typeof opponent === 'string' && opponent && rest.vs === undefined && VERSUS_PAGES.includes(page)
    ? { ...rest, vs: opponent }
    : rest
