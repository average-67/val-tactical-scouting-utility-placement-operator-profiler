import { useQueryClient } from '@tanstack/react-query'
import { getHistoryQueryKey, history, type HistoryParams } from '@/api/generated'
import { ok } from '@/lib/query/api'
import { gameItemsFromHistory, type GameItem } from '@/lib/text/game-items'
import { usePageSearch, useRouteTeam, useTeamList } from '@/hooks/use-teams'

const sameComp = (a: string[], b: string[]) =>
  [...a].sort().join().toLowerCase() === [...b].sort().join().toLowerCase()

export function useHistoryGames(extra: HistoryParams = {}, comp?: string[]) {
  const team = useRouteTeam()
  const s = usePageSearch()
  const client = useQueryClient()
  const { options } = useTeamList()
  const params: HistoryParams = {
    window: s.window,
    opponent: s.against,
    map: s.map,
    agent: s.agent,
    ability: s.ability,
    ...extra,
  }
  const load = async (): Promise<GameItem[]> => {
    if (!team) return []
    const res = await client.fetchQuery({
      queryKey: getHistoryQueryKey(team, params),
      queryFn: ({ signal }) => history(team, params, { signal }),
    })
    const out = ok(res)
    if (!out) throw new Error('history failed')
    const matches = comp
      ? out.matches.map((m) => ({ ...m, games: m.games.filter((x) => sameComp(x.agents, comp)) }))
      : out.matches
    return gameItemsFromHistory(matches, (o) => options.find((t) => t.slug === o)?.tag ?? o)
  }
  return { key: JSON.stringify([team, params, comp]), load }
}
