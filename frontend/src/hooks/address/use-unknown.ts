import { useLocation } from '@tanstack/react-router'
import { MAPS } from '@/lib/game/val-assets'
import { tabOf } from '@/lib/nav/nav'
import { type PageSearch, searchFor } from '@/lib/nav/page-search'
import { usePageSearch, useRouteTeam, useTeamList } from '@/hooks/data/use-teams'

type Unknown = { code: string; params: Record<string, string> }

export function useUnknown(): Unknown | undefined {
  const page = useLocation({ select: (l) => tabOf(l.pathname) })
  const { vs, against, map }: PageSearch = searchFor(page, usePageSearch())
  const { list } = useTeamList()
  const team = useRouteTeam()
  const opponent = vs ?? against
  if (opponent && opponent === team) return { code: 'same_team', params: { opponent } }
  if (opponent && list.length > 0 && !list.some((t) => t.slug === opponent))
    return { code: 'opponent_not_found', params: { opponent } }
  if (map && !MAPS.has(map)) return { code: 'map_not_found', params: { map } }
}
