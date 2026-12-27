import type { Field, PanelProps } from './filter-panel'
import { windowLabel } from '@/lib/nav/window'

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

// what a field has chosen, in words: a whole row goes by the row's name
export const namesOf = (f: Field) =>
  f.choices.some((c) => c.whole && f.values.includes(c.value))
    ? [f.label]
    : f.values.map((v) => f.choices.find((c) => c.value === v)?.label ?? v)

export const listed = (names: string[], any: string, most = 3) =>
  names.length === 0
    ? any
    : names.length > most
      ? `${names.slice(0, most - 1).join(', ')} +${names.length - most + 1}`
      : names.join(', ')
