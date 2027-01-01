import { GoPicture } from '@/components/shared/layout/go'
import { useLinks } from '@/hooks/address/use-links'
import { useTeamList, useTeamOption } from '@/hooks/data/use-teams'
import { TeamBadge } from './team-badge'

type TeamPictureProps = { slug: string; className: string }

export function TeamPicture({ slug, className }: TeamPictureProps) {
  const team = useTeamOption(slug)
  const links = useLinks()
  const { name } = useTeamList()
  const tag = team?.tag ?? slug.slice(0, 3)
  return (
    <GoPicture go={team && links.team(slug)} label={`${name(slug)}, ${tag}`}>
      <TeamBadge slug={slug} tag={tag} className={className} />
    </GoPicture>
  )
}
