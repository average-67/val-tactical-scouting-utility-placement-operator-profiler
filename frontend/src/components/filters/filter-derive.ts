import type { Filters } from '@/api/generated'
import type { Scope } from '@/lib/nav/scope'
import { sameCut } from '@/hooks/page-scope'
import { windowLabel } from '@/lib/nav/window'
import { mapTitle } from '@/lib/text/format'
import type { WindowChoice } from './filter-panel'

export type WindowSearch = { window?: string; map?: string; vs?: string; against?: string }

export type ResolvedWindow = { defaultWindow: string | undefined; current: string; used: string }

export function resolveWindow(
  f: Filters | undefined,
  scope: Scope | undefined,
  window: string | undefined,
  pageDefault: string | undefined,
): ResolvedWindow {
  const defaultWindow = pageDefault ?? f?.meta?.value ?? scope?.window
  const current = window ?? defaultWindow ?? ''
  const used = sameCut(f, scope?.window, current) ? current : (scope?.window ?? current)
  return { defaultWindow, current, used }
}

export function windowChoices(
  f: Filters | undefined,
  g: Filters | undefined,
  map: string | undefined,
): WindowChoice[] {
  const onThisMap = new Map((g?.windows ?? []).map((w) => [w.value, w.played]))
  const listedWindows = new Set((f?.windows ?? []).map((w) => w.value))
  return (f?.windows ?? []).map((w) => ({
    value: w.value,
    label: windowLabel(w.value),
    count: map ? (onThisMap.get(w.value) ?? 0) : w.played,
    off:
      map && !onThisMap.get(w.value)
        ? `No games for this team on ${mapTitle(map)} in ${windowLabel(w.value)}`
        : undefined,
    kind: w.kind,
    also: w.also?.filter((x) => !listedWindows.has(x)),
  }))
}

export const patchChoices = (f: Filters | undefined) =>
  (f?.patches ?? []).map((x) => ({
    value: x.patch,
    label: x.patch,
    count: x.played,
    scopes: [...(x.seasons ?? []), ...(x.events ?? [])],
  }))

export const hiddenWindows = (f: Filters | undefined) =>
  Object.fromEntries((f?.unavailable ?? []).map((w) => [w.value, w.played]))

export const windowAnswer = (f: Filters | undefined, used: string) => {
  const games = (f?.windows ?? []).find((w) => w.value === used || w.also?.includes(used))?.played
  return games !== undefined ? { value: used, games } : undefined
}

export const lastOffReason = (
  search: Pick<WindowSearch, 'vs' | 'against'>,
  keys: readonly string[],
) =>
  (search.vs && keys.includes('vs')) || (search.against && keys.includes('against'))
    ? 'Not with an opponent: clear the opponent first'
    : undefined
