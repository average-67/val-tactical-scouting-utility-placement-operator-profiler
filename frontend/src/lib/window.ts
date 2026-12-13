import type { Filters } from '@/api/generated'

const eventLabel = (value: string) =>
  value
    .split('-')
    .map((w) => (/^\d/.test(w) ? w : /^(br|na|latam|emea|vct|gc)$/.test(w) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ')

/** A window value from /filters in words: "Patches 10.05–11.00", "Season 2025", "VCT Americas Stage 2 2025, Patch 11.00", "Last 10 maps". */
export function windowLabel(value: string, _filters?: Filters) {
  if (value === 'all') return 'All games'
  if (/^\d{4}$/.test(value)) return `Season ${value}`
  const combined = value.match(/^(?:(\d{4})|(.+))~patches-(.+)-(.+)$/)
  if (combined) {
    const [, season, event, start, end] = combined
    return `${season ? `Season ${season}` : eventLabel(event)}, ${start === end ? `Patch ${start}` : `Patches ${start}–${end}`}`
  }
  const last = value.match(/^last-(\d+)$/)
  if (last) return `Last ${last[1]} maps`
  const patches = value.match(/^patches-(.+)-(.+)$/)
  if (patches) return patches[1] === patches[2] ? `Patch ${patches[1]}` : `Patches ${patches[1]}–${patches[2]}`
  return eventLabel(value)
}

/** A window key split into its scope (a season, an event or all games) and its patch range: `2026~patches-16.2-16.4`, `patches-16.17-16.17`, `2026`. */
export function splitWindow(value: string): { scope: string; from?: string; to?: string } {
  const [head, tail] = value.includes('~') ? value.split('~') : value.startsWith('patches-') ? ['all', value] : [value, undefined]
  const m = tail?.match(/^patches-(.+)-(.+)$/)
  return { scope: head, from: m?.[1], to: m?.[2] }
}
export const rangeKey = (scope: string, from: string, to: string) => `${scope === 'all' ? '' : `${scope}~`}patches-${from}-${to}`
