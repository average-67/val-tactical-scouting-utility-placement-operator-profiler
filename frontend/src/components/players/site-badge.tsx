import { cn } from '@/lib/utils'

const SITE_LOOK: Record<string, string> = {
  A: 'bg-chart-1/35',
  B: 'bg-chart-2/35',
  C: 'bg-(--kind-flash)/35',
}
const COUNT_LOOK = 'bg-track'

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
