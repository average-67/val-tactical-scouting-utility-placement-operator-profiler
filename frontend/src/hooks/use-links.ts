import type { Go } from '@/lib/nav/go'
import { type PageName, pickTarget, teamTarget } from '@/lib/nav/nav'
import { type PageSearch, searchFor } from '@/lib/nav/page-search'
import { useCarriedSearch } from './use-carried-search'
import { usePageSearch, useRouteTeam } from './use-teams'

export function useLinks(of?: string) {
  const here = useRouteTeam() ?? ''
  const team = of ?? here
  const { window } = usePageSearch()
  const { vs } = useCarriedSearch(team, true)
  const to = (page: PageName, picked: PageSearch): Go =>
    teamTarget(team, page, searchFor(page, { window, vs, ...picked }))
  return {
    team: (slug: string): Go => pickTarget(slug, undefined, { vs }),
    map: (chosen: string) => to('veto', { chosen }),
    agent: (agent: string, map?: string) => to('players', { agent, map }),
    player: (player: string, map?: string) => to('players', { player, map }),
    gun: (weapon: string, map?: string) =>
      to('operator', { weapon, map, all: map ? undefined : true }),
    ability: (ability: string, map?: string, against?: string) =>
      to('utility', { ability, map, against }),
    kind: (kind: string, map?: string) => to('utility', { kind, map }),
    match: (match: string, matchOn?: string) => to('match', { match, matchOn }),
  }
}
