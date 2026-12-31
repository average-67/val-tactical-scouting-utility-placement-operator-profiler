import { useLocation } from '@tanstack/react-router'
import { Swords } from 'lucide-react'
import { useFilterValues } from '@/api/generated'
import { Flag } from '@/components/shared/pictures/player-flag'
import { TeamBadge } from '@/components/teams/team-badge'
import { useCarriedSearch } from '@/hooks/address/use-carried-search'
import { usePageSearch, useTeamList } from '@/hooks/data/use-teams'
import { pageOf, tabOf, USES } from '@/lib/nav/nav'
import { ok } from '@/lib/query/api'
import { teamPlace } from '@/lib/teams/team-info'
import { WindowKind } from '@/lib/nav/window'
import { cn } from '@/lib/utils'
import { SidebarGroup } from '@/components/ui/sidebar'
import { SideTeam } from './side-team'
import { unitCount } from '@/lib/text/units'

type ContextProps = { team: string; rail?: boolean }

export function SidebarContext({ team, rail = false }: ContextProps) {
  const search = usePageSearch()
  const vs = useCarriedSearch(team, true).vs
  const next = useCarriedSearch(team).vs
  const page = useLocation({ select: (l) => pageOf(l.pathname) })
  const tab = useLocation({ select: (l) => tabOf(l.pathname) })
  const use = tab && USES[tab]
  const { options } = useTeamList()
  const window = search.window ?? WindowKind.all
  const f = ok(useFilterValues(team, { window }).data)
  const back = { ...search, vs: next, ...(page ? { from: `/${page}` } : {}) }
  const opp = options.find((t) => t.slug === vs)
  const met = f?.opponents.find((o) => o.value === vs)?.games ?? 0
  const place = opp && teamPlace(opp)
  const need = use?.vs === 'needs' && !opp
  return (
    <SidebarGroup>
      <SideTeam
        go={{ to: '/teams/$team/opponent', params: { team }, search: back }}
        label={opp ? `Change the opponent: ${opp.name}.` : 'Choose the next opponent.'}
        art={
          opp ? (
            <TeamBadge slug={opp.slug} tag={opp.tag} className="size-10" />
          ) : (
            <span
              className={cn(
                'grid size-10 shrink-0 place-items-center rounded-md',
                need && 'outline-1 -outline-offset-2 outline-accent-text outline-dashed',
              )}
            >
              <Swords aria-hidden className="size-5 text-muted-foreground" />
            </span>
          )
        }
        name={opp ? `vs ${opp.name}` : 'No opponent set'}
        empty={!opp}
        rail={rail}
      >
        {opp ? (
          <span className="mt-0.5 flex items-center gap-1.5 text-caption text-muted-foreground">
            {place?.flag && <Flag src={place.flag} />}
            <span className="truncate">
              {met
                ? `${unitCount(met)} met`
                : f && (window === WindowKind.all ? 'Not met yet' : 'No maps met')}
            </span>
          </span>
        ) : (
          <span
            className={cn(
              'block truncate text-caption',
              need ? 'font-medium text-accent-text' : 'text-faint',
            )}
          >
            Choose one
          </span>
        )}
      </SideTeam>
    </SidebarGroup>
  )
}
