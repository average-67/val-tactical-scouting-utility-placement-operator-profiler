export const WindowKind = {
  all: 'all',
  season: 'season',
  event: 'event',
  patch: 'patch',
} as const
export type WindowKind = (typeof WindowKind)[keyof typeof WindowKind]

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
  const patches = value.match(/^patches-(.+)-(.+)$/)
  if (patches)
    return patches[1] === patches[2] ? `Patch ${patches[1]}` : `Patches ${patches[1]}–${patches[2]}`
  return eventLabel(value)
}
