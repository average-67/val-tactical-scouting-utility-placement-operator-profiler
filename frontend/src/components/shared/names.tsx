import { useLineup } from '@/hooks/use-lineup'
import { useLinks } from '@/hooks/use-links'
import { useTeamList, useTeamOption } from '@/hooks/use-teams'
import { capitalise, mapTitle } from '@/lib/text/format'
import { GoLink } from './go'

type TeamNameProps = { slug: string; className?: string }

export function TeamName({ slug, className }: TeamNameProps) {
  const team = useTeamOption(slug)
  const links = useLinks()
  const { name } = useTeamList()
  return (
    <GoLink go={team && links.team(slug)} className={className}>
      {name(slug)}
    </GoLink>
  )
}

type MapNameProps = { map: string; className?: string }

export function MapName({ map, className }: MapNameProps) {
  const links = useLinks()
  return (
    <GoLink go={links.map(map)} className={className}>
      {mapTitle(map)}
    </GoLink>
  )
}

type OnMapProps = { name: string; of?: string; map?: string }

export function PlayerName({ name, of, map }: OnMapProps) {
  const { player } = useLineup(of)
  return <GoLink go={player(name, map)}>{name}</GoLink>
}

export function AgentName({ name, of, map }: OnMapProps) {
  const links = useLinks(of)
  return <GoLink go={links.agent(name, map)}>{capitalise(name)}</GoLink>
}
