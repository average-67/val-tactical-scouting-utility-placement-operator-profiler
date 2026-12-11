import type { Filters } from '@/api/generated'

/** A window value from /filters in words: "Patches 16.11–16.17", "Season 2026", an event's own name. */
export function windowLabel(value: string, _filters?: Filters) {
  if (value === 'all') return 'All games'
  if (/^\d{4}$/.test(value)) return `Season ${value}`
  const patches = value.match(/^patches-(.+)-(.+)$/)
  if (patches) return patches[1] === patches[2] ? `Patch ${patches[1]}` : `Patches ${patches[1]}–${patches[2]}`
  return value.split('-').map((w) => (/^\d/.test(w) ? w : /^(br|na|latam|emea|vct|gc)$/.test(w) ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1))).join(' ')
}
