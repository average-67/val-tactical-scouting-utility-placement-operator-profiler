import type { Field, PanelProps } from './filter-panel'
import { windowFields } from './window-parts'

export function windowCount(p: PanelProps) {
  const used = p.answer?.value ?? p.window
  const name =
    p.windows.find((w) => w.value === used || w.also?.includes(used))?.label ??
    p.labelOf?.(used) ??
    used
  const winCount =
    p.answer?.games ??
    p.windows.find((w) => w.value === p.window || w.also?.includes(p.window))?.count
  if (winCount === undefined) return { winCount, winText: name }
  const cut = p.total !== undefined && p.total !== winCount
  return { winCount, winText: `${name}, ${cut ? `${p.total} of ${winCount}` : winCount} ${p.unit}` }
}

const isPinned = (f: Field) => !f.segmented && (f.required || f.key === 'map')

export function splitFields(p: PanelProps) {
  const pinned = p.fields.filter(isPinned)
  const rows = p.fields.filter((f) => f.required && f.segmented)
  const optional = [
    ...(p.window ? windowFields(p) : []),
    ...p.fields.filter((f) => !f.required && !isPinned(f)),
  ]
  const active = optional.filter((f) => f.values.length > 0)
  const count = active.reduce((a, f) => a + f.values.length, 0)
  const picked = pinned.some((f) => !f.required && f.values.length > 0)
  const moved = !!p.window && p.window !== p.defaultWindow
  return {
    pinned,
    rows,
    optional,
    active,
    count,
    clearable: (count > 0 || moved || picked) && !p.loading,
  }
}

export const compactCount = (count: number, windowChanged: number, pinned: Field[]) =>
  count + windowChanged + pinned.filter((f) => !f.required && f.values.length > 0).length
