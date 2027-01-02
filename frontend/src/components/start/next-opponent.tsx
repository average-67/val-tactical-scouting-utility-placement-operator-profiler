import { Link } from '@tanstack/react-router'
import { ArrowRight, ChevronRight } from 'lucide-react'
import { Block } from '@/components/shared/layout/block'
import { TeamBadge } from '@/components/teams/team-badge'
import { useLikely } from '@/hooks/data/use-likely'
import { useTeamList } from '@/hooks/data/use-teams'
import { NEXT_MARK } from '@/lib/game/guide'
import { rememberMyTeam } from '@/lib/nav/carry'
import { type Go, staysInTab } from '@/lib/nav/go'
import { teamTarget } from '@/lib/nav/nav'
import { cn } from '@/lib/utils'

const IN_A_TILE = 6
const IN_A_ROW = 4

type LikelyTeamsProps = {
  team: string
  linkOf: (slug: string) => Go
  most: number
  off?: (slug: string) => string | undefined
  className?: string
}

export function LikelyTeams({ team, linkOf, most, off, className }: LikelyTeamsProps) {
  const likely = useLikely(team)
    .filter((t) => !off?.(t.slug))
    .slice(0, most)
  return (
    <ul aria-label="Possible opponents" className={cn('grid gap-1.5', className)}>
      {likely.map(({ slug, name, tag, why }) => (
        <li key={slug}>
          <Link
            {...linkOf(slug)}
            className="tap group/next grid h-full min-h-14 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-md bg-raised p-2.5 hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring"
          >
            <TeamBadge slug={slug} tag={tag} className="size-8" />
            <span className="min-w-0">
              <span className="block leading-5 font-semibold text-pretty group-hover/next:text-(--accent-text)">
                {name}
              </span>
              <span className="block text-caption text-muted-foreground">{why}</span>
            </span>
            <ChevronRight aria-hidden className="size-4 text-muted-foreground" />
          </Link>
        </li>
      ))}
    </ul>
  )
}

type NextOpponentProps = Pick<LikelyTeamsProps, 'team' | 'linkOf' | 'off'> & { more?: Go }

export const NextOpponent = ({ team, linkOf, off, more }: NextOpponentProps) => (
  <Block
    mark={NEXT_MARK}
    title="Possible opponents"
    lead="Press a team: every page then sets the two side by side."
    sub="The next planned matches first, then the teams of the same league they met most."
    className={cn('border-brand/60', !more && 'glows')}
    aside={
      more && (
        <Link {...more} className="text-accent-text">
          All <ArrowRight aria-hidden className="inline size-3.5" />
        </Link>
      )
    }
  >
    <LikelyTeams
      team={team}
      linkOf={linkOf}
      off={off}
      most={more ? IN_A_TILE : IN_A_ROW}
      className={more ? 'h-full' : '@md:grid-cols-2 @3xl:grid-cols-4'}
    />
  </Block>
)

type StartOpponentProps = { team: string; window: string }

export function StartOpponent({ team, window }: StartOpponentProps) {
  const known = useTeamList().list.length > 0
  if (!known) return null
  return (
    <NextOpponent
      team={team}
      linkOf={(vs) => ({
        ...teamTarget(team, undefined, { window, vs }),
        onClick: (e) => staysInTab(e) && rememberMyTeam(vs),
      })}
      more={{ to: '/teams/$team/opponent', params: { team }, search: { window } }}
    />
  )
}
