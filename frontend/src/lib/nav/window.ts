import type { Window } from '@/api/generated'
import { APP } from '@/lib/game/app'

export const ALL_GAMES = 'all'

export type Cut = { scopes: string[]; from?: string; to?: string }

const eventLabel = (slug: string) =>
  slug
    .split('-')
    .map((w) => (APP.capitals.test(w) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ')

const scopeLabel = (scope: string) =>
  /^\d{4}$/.test(scope) ? `Season ${scope}` : eventLabel(scope)

const patchLabel = (from: string, to: string) =>
  from === to ? `Patch ${from}` : `Patches ${from}–${to}`

export const windowKey = (w: string | Window) => (typeof w === 'string' ? w : w.key)

export function splitWindow(key: string): Cut {
  const [scope, range] = key.startsWith('patches-') ? [ALL_GAMES, key] : key.split('~')
  const [, from, to] = range?.match(/^patches-(.+)-(.+)$/) ?? []
  return { scopes: scope === ALL_GAMES ? [] : scope.split(','), from, to }
}

export function joinWindow({ scopes, from, to }: Cut): string {
  const range = from && to ? `patches-${from}-${to}` : ''
  return [scopes.toSorted().join(','), range].filter(Boolean).join('~') || ALL_GAMES
}

export function windowNames(key: string): string[] {
  const { scopes, from, to } = splitWindow(key)
  return [...scopes.map(scopeLabel), ...(from && to ? [patchLabel(from, to)] : [])]
}

export const windowLabel = (w: string | Window) =>
  windowNames(windowKey(w)).join(', ') || 'All games'
