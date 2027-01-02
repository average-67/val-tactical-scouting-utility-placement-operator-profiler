import { useFilterValues } from '@/api/generated'
import { useTeamList } from '@/hooks/data/use-teams'
import { ALL_GAMES } from '@/lib/nav/window'
import { ok } from '@/lib/query/api'
import { likelyOpponents } from '@/lib/teams/likely'

export function useLikely(team: string) {
  const { options } = useTeamList()
  const met = ok(useFilterValues(team, { window: ALL_GAMES }).data)?.opponents
  if (!met) return []
  return likelyOpponents(team, options, new Map(met.map((o) => [o.value, o.games])))
}
