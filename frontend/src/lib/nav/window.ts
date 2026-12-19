import { WindowKind } from '@/api/generated'
const eventLabel = (value: string) =>
  value
    .split('-')
    .map((w) =>
      /^\d/.test(w)
        ? w
        : /^(br|na|latam|emea|vct|gc)$/.test(w)
          ? w.toUpperCase()
          : w.charAt(0).toUpperCase() + w.slice(1),
    )
    .join(' ')

export function windowLabel(value: string) {
  if (value === WindowKind.all) return 'All games'
  if (/^\d{4}$/.test(value)) return `Season ${value}`
  const combined = value.match(/^(?:(\d{4})|(.+))~patches-(.+)-(.+)$/)
  if (combined) {
    const [, season, event, start, end] = combined
    return `${season ? `Season ${season}` : eventLabel(event)}, ${start === end ? `Patch ${start}` : `Patches ${start}–${end}`}`
  }
  const last = value.match(/^last-(\d+)$/)
  if (last) return `Last ${last[1]} maps`
  const patches = value.match(/^patches-(.+)-(.+)$/)
  if (patches)
    return patches[1] === patches[2] ? `Patch ${patches[1]}` : `Patches ${patches[1]}–${patches[2]}`
  return eventLabel(value)
}

export function splitWindow(value: string): { scope: string; from?: string; to?: string } {
  const [head, tail] = value.includes('~')
    ? value.split('~')
    : value.startsWith('patches-')
      ? [WindowKind.all, value]
      : [value, undefined]
  const m = tail?.match(/^patches-(.+)-(.+)$/)
  return { scope: head, from: m?.[1], to: m?.[2] }
}
export const rangeKey = (scope: string, from: string, to: string) =>
  `${scope === WindowKind.all ? '' : `${scope}~`}patches-${from}-${to}`
