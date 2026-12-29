import { GUNS } from '@/lib/game/guns'
import type { Go } from '@/lib/nav/go'
import { type PageName, teamTarget } from '@/lib/nav/nav'
import { type PageSearch, searchFor } from '@/lib/nav/page-search'
import { useCarriedSearch } from './use-carried-search'
import { usePageSearch, useRouteTeam, useTab } from './use-teams'

const given = (picked: PageSearch) =>
  Object.fromEntries(Object.entries(picked).filter(([, v]) => v !== undefined))

export function useLinks(of?: string) {
  const here = useRouteTeam() ?? ''
  const team = of ?? here
  // a link on a number keeps the games it was counted from
  const search = usePageSearch()
  const tab = useTab()
  const { window } = search
  const { vs } = useCarriedSearch(team, true)
  const to = (page: PageName, picked: PageSearch): Go =>
    teamTarget(
      team,
      page,
      searchFor(page, {
        ...(page === tab && team === here ? search : { window, vs }),
        ...given(picked),
      }),
    )
  return {
    team: (slug: string): Go =>
      teamTarget(slug, undefined, { window, vs: vs === slug ? undefined : vs }),
    map: (chosen: string) => to('veto', { chosen }),
    agent: (agent: string, map?: string) => to('players', { agent, map }),
    player: (player: string, map?: string) => to('players', { player, map }),
    gun: (weapon: string, map?: string) => GUNS[weapon] && to('operator', { weapon, map }),
    ability: (ability: string, map?: string, against?: string) =>
      to('utility', { ability, map, against }),
    kind: (kind: string, map?: string) => to('utility', { kind, map }),
    match: (match: string, matchOn?: string) => to('match', { match, matchOn }),
  }
}
