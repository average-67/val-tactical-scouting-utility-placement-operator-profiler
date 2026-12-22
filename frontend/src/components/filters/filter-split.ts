import type { Field, PanelProps } from './filter-panel'
import { WindowKind, windowLabel } from '@/lib/nav/window'

export function windowCount(p: PanelProps) {
  const used = p.answer?.value ?? p.window
  const name = p.windows.find((w) => w.value === used)?.label ?? windowLabel(used)
  const winCount = p.answer?.games ?? p.windows.find((w) => w.value === p.window)?.count
  if (winCount === undefined) return { winCount, winText: name }
  const cut = p.total !== undefined && p.total !== winCount
  return {
    winCount,
    winText: `${name}, ${cut ? `${p.total} of ${winCount}` : winCount} ${p.unit}`,
  }
}

const isPinned = (f: Field) => f.pin || (!f.segmented && (f.required || f.key === 'map'))

const isRow = (f: Field) => !!f.required && !!f.segmented

export function splitFields(p: PanelProps, everyChip = false) {
  const pin = everyChip ? (f: Field) => !isRow(f) : isPinned
  const pinned = p.fields.filter(pin)
  const rows = p.fields.filter(isRow)
  const optional = p.fields.filter((f) => !f.required && !pin(f))
  const active = optional.filter((f) => f.values.length > 0)
  const count = p.fields.reduce((a, f) => a + (f.required ? 0 : f.values.length), 0)
  const moved = !!p.window && p.window !== WindowKind.all
  return {
    pinned,
    rows,
    optional,
    active,
    count,
    clearable: (count > 0 || moved) && !p.loading,
  }
}
