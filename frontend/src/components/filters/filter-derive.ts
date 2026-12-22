import type { FiltersOut } from '@/api/generated'
import { WindowKind, windowLabel } from '@/lib/nav/window'
import type { WindowChoice } from './filter-panel'

export function windowChoices(f: FiltersOut | undefined): WindowChoice[] {
  const of = (kind: WindowKind, rows: FiltersOut['seasons'] = []) =>
    rows.map((x) => ({ value: x.value, label: windowLabel(x.value), count: x.games, kind }))
  return [
    { value: WindowKind.all, label: windowLabel(WindowKind.all), kind: WindowKind.all },
    ...of(WindowKind.season, f?.seasons),
    ...of(WindowKind.event, f?.events),
  ]
}

export const patchChoices = (f: FiltersOut | undefined) =>
  (f?.patches ?? []).map((x) => ({ value: x.value, label: x.value, count: x.games }))

export const windowAnswer = (f: FiltersOut | undefined, used: string) =>
  f && f.window.key === used ? { value: used, games: f.games } : undefined
