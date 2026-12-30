import { Link } from '@tanstack/react-router'
import { TeamBadge } from '@/components/teams/team-badge'
import { useTeamList } from '@/hooks/use-teams'
import type { Go } from '@/lib/nav/go'
import { live, percentText, type Share } from '@/lib/stats/shapes'
import { shareCard } from '@/lib/stats/tip-cards'
import { oneBar } from '@/lib/stats/tip-bar'
import { tipOn } from '@/lib/app/tips'
import { cn } from '@/lib/utils'

type TeamSharesProps = {
  rows: { slug: string; share?: Share | null }[]
  unit: string
  go: Go
}

export function TeamShares({ rows, unit, go }: TeamSharesProps) {
  const { name, options } = useTeamList()
  const shown = rows.flatMap(({ slug, share }) => (live(share) ? [{ slug, share }] : []))
  if (shown.length === 0)
    return <p className="mt-2 text-caption text-muted-foreground">No {unit} played on it</p>
  return (
    <ul className="mt-2 grid justify-items-start gap-1">
      {shown.map(({ slug, share }) => {
        const first = slug === rows[0].slug
        const tag = options.find((o) => o.slug === slug)?.tag ?? slug.slice(0, 3)
        const card = shareCard(name(slug), share, {
          unit,
          sub: 'Won',
          picture: <TeamBadge slug={slug} tag={tag} className="size-9" />,
        })
        return (
          <li key={slug}>
            <Link
              {...go}
              {...tipOn(oneBar(card, share))}
              className={cn(
                'relative flex items-center gap-2 rounded-xs font-label font-bold tabular-nums focus-visible:outline-2 focus-visible:outline-ring',
                first ? 'text-kpi' : 'text-section text-muted-foreground',
              )}
            >
              <span className="grid w-8 shrink-0 place-items-center">
                <TeamBadge slug={slug} tag={tag} className={first ? 'size-8' : 'size-5'} />
              </span>
              <span className="sr-only">{name(slug)}</span>
              <span className="flex items-baseline gap-1.5">
                {percentText(share)}{' '}
                <span className="font-sans text-label font-normal text-muted-foreground">won</span>
              </span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
