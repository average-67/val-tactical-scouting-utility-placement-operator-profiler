import type { Field, PanelProps } from './filter-panel'
import { windowLabel } from '@/lib/nav/window'

export function windowCount(p: PanelProps) {
  const used = p.answer?.value ?? p.window
  const name = windowLabel(used)
  const winCount = p.answer?.games
  if (winCount === undefined) return { winCount, winText: name }
  const cut = p.total !== undefined && p.total !== winCount
  return {
    winCount,
    winText: `${name}, ${cut ? `${p.total}/${winCount}` : winCount} ${p.unit}`,
  }
}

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
