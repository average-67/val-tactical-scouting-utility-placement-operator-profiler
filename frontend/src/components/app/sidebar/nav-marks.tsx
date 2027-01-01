import { TeamBadge } from '@/components/teams/team-badge'
import { useTeamList } from '@/hooks/data/use-teams'
import { tabOf, USES } from '@/lib/nav/nav'

type NavMarksProps = { to: string; vs?: string }

export function NavMarks({ to, vs }: NavMarksProps) {
  const tab = tabOf(to)
  const opp = useTeamList().options.find((t) => t.slug === vs)
  const use = tab && USES[tab]?.vs
  if (!use || (!opp && use !== 'needs')) return null
  return (
    <span className="rail-fade ml-auto flex items-center gap-1">
      {opp && (
        <span aria-hidden className="contents">
          <TeamBadge slug={opp.slug} tag={opp.tag} className="size-5" />
        </span>
      )}
      <span className="sr-only">, {opp ? `vs ${opp.name}` : 'needs an opponent'}</span>
    </span>
  )
}
