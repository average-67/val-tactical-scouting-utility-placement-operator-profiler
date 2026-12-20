import { useQueryClient } from '@tanstack/react-query'
import { getHistoryQueryKey, history, type HistoryParams } from '@/api/generated'
import { ok } from '@/lib/query/api'
import { gameItemsFromHistory, type GameItem } from '@/lib/text/game-items'
import { usePageSearch, useRouteTeam, useTeamList } from '@/hooks/use-teams'

// Loader for GamesPopover: this team's maps under the page's window, vs, map, agent and ability, plus `extra`.
export function useHistoryGames(extra: HistoryParams = {}): () => Promise<GameItem[]> {
  const team = useRouteTeam()
  const s = usePageSearch()
  const client = useQueryClient()
  const { options } = useTeamList()
  const params: HistoryParams = {
    window: s.window,
    opponent: s.vs,
    map: s.map,
    agent: s.agent,
    ability: s.ability,
    ...extra,
  }
  return async () => {
    if (!team) return []
    const res = await client.fetchQuery({
      queryKey: getHistoryQueryKey(team, params),
      queryFn: ({ signal }) => history(team, params, { signal }),
    })
    const out = ok(res)
    if (!out) throw new Error('history failed')
    return gameItemsFromHistory(out.matches, (o) => options.find((t) => t.slug === o)?.tag ?? o)
  }
}
