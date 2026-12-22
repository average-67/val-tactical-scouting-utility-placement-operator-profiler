import type { FiltersOut } from '@/api/generated'
import type { Scope } from '@/lib/nav/scope'
import { WindowKind, windowLabel } from '@/lib/nav/window'
import type { WindowChoice } from './filter-panel'
import { SPAN, byVersion } from './window-parts'

type ResolvedWindow = { defaultWindow: string | undefined; current: string; used: string }

export function resolveWindow(
  scope: Scope | undefined,
  window: string | undefined,
  pageDefault: string | undefined,
): ResolvedWindow {
  const defaultWindow = pageDefault ?? WindowKind.all
  const current = window ?? defaultWindow ?? ''
  return { defaultWindow, current, used: scope?.window ?? current }
}

const patchRanges = (f: FiltersOut): FiltersOut['seasons'] =>
  f.ranges.flatMap((value) => {
    const [, from, to] = SPAN.exec(value) ?? []
    if (!from || !to) return []
    const inside = f.patches.filter(
      (p) => byVersion(from, p.value) <= 0 && byVersion(p.value, to) <= 0,
    )
    return [{ value, games: inside.reduce((n, p) => n + p.games, 0) }]
  })

export function windowChoices(f: FiltersOut | undefined): WindowChoice[] {
  const of = (kind: WindowKind, rows: FiltersOut['seasons'] = []) =>
    rows.map((x) => ({ value: x.value, label: windowLabel(x.value), count: x.games, kind }))
  return [
    { value: WindowKind.all, label: windowLabel(WindowKind.all), kind: WindowKind.all },
    ...of(WindowKind.season, f?.seasons),
    ...of(WindowKind.event, f?.events),
    ...of(WindowKind.patch, f && patchRanges(f)),
  ]
}

export const windowAnswer = (f: FiltersOut | undefined, used: string) =>
  f && f.window.key === used ? { value: used, games: f.games } : undefined
