import { cn } from '@/lib/utils'

const SITE_LOOK: Record<string, string> = {
  A: 'bg-chart-1/18 text-chart-1',
  B: 'bg-chart-2/18 text-chart-2',
  C: 'bg-chart-5/45 text-foreground',
}
const COUNT_LOOK = 'bg-muted-foreground/18 text-muted-foreground'

export const siteOf = (place?: string | null) => place?.match(/^[ABC](?= )/)?.[0]

type SiteBadgeProps = { site: string; said?: string }

export const SiteBadge = ({ site, said }: SiteBadgeProps) => (
  <span
    className={cn(
      'relative grid size-6.5 shrink-0 place-items-center rounded-xs text-section leading-none font-medium',
      SITE_LOOK[site] ?? COUNT_LOOK,
    )}
  >
    {said && <span className="sr-only">{said} </span>}
    <span>{site}</span>
  </span>
)
