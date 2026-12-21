import { MapImage } from '@/components/shared/map-image'
import { TeamBadge } from '@/components/teams/team-badge'
import { useTeamList } from '@/hooks/use-teams'
import { tabOf, USES } from '@/lib/nav/nav'
import { mapTitle } from '@/lib/text/format'

type NavMarksProps = { to: string; map?: string; vs?: string }

// beside a tab: the sidebar's map and opponent when the tab counts them
export function NavMarks({ to, map, vs }: NavMarksProps) {
  const tab = tabOf(to)
  const opp = useTeamList().options.find((t) => t.slug === vs)
  const use = tab ? USES[tab] : undefined
  if (!use) return null
  const marks = [
    use.vs &&
      (opp ? <TeamBadge key="vs" slug={opp.slug} tag={opp.tag} className="size-5" /> : null),
    use.map && (map ? <MapImage key="map" map={map} width={22} height={14} /> : null),
  ].filter(Boolean)
  const said = [
    use.vs && (opp ? `vs ${opp.name}` : use.vs === 'needs' ? 'needs an opponent' : ''),
    use.map && (map ? `on ${mapTitle(map)}` : use.map === 'needs' ? 'needs a map' : ''),
  ]
    .filter(Boolean)
    .join(', ')
  return (
    <span className="rail-fade ml-auto flex items-center gap-1">
      <span aria-hidden className="contents">
        {marks}
      </span>
      <span className="sr-only">, {said}</span>
    </span>
  )
}
