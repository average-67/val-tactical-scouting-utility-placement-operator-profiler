import type { FiltersOut } from '@/api/generated'
import type { Scope } from '@/lib/nav/scope'
import { WindowKind, windowLabel } from '@/lib/nav/window'
import type { WindowChoice } from './filter-panel'

export type WindowSearch = { window?: string; map?: string; vs?: string; against?: string }

export type ResolvedWindow = { defaultWindow: string | undefined; current: string; used: string }

// Every page starts on all games (Any) unless it names its own default.
export function resolveWindow(
  scope: Scope | undefined,
  window: string | undefined,
  pageDefault: string | undefined,
): ResolvedWindow {
  const defaultWindow = pageDefault ?? WindowKind.all
  const current = window ?? defaultWindow ?? ''
  return { defaultWindow, current, used: scope?.window ?? current }
}

export function windowChoices(f: FiltersOut | undefined): WindowChoice[] {
  const of = (kind: WindowKind, rows: FiltersOut['seasons'] = []) =>
    rows.map((x) => ({ value: x.value, label: windowLabel(x.value), count: x.maps, kind }))
  return [
    { value: WindowKind.all, label: windowLabel(WindowKind.all), kind: WindowKind.all },
    ...of(WindowKind.season, f?.seasons),
    ...of(WindowKind.event, f?.events),
    ...of(WindowKind.patch, f?.patches),
  ]
}

export const windowAnswer = (f: FiltersOut | undefined, used: string) =>
  f && f.window.key === used ? { value: used, games: f.games } : undefined
