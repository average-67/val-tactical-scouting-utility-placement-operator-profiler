const SITE_COLOUR: Record<string, string> = {
  A: 'var(--chart-1)',
  B: 'var(--chart-2)',
  C: 'var(--chart-5)',
}

export const siteOf = (place?: string | null) => place?.match(/^[ABC](?= )/)?.[0]

type SiteBadgeProps = { site: string; said: string }

export function SiteBadge({ site, said }: SiteBadgeProps) {
  const color = SITE_COLOUR[site] ?? 'var(--muted-foreground)'
  return (
    <span
      className="relative grid size-6.5 shrink-0 place-items-center rounded-xs text-section leading-none font-bold"
      style={{ color, background: `color-mix(in srgb, ${color} 18%, transparent)` }}
    >
      <span className="sr-only">{said} </span>
      <span>{site}</span>
    </span>
  )
}
