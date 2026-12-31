import { useOneGame, useOneRound } from '@/api/generated'
import { ok } from '@/lib/query/api'

const once = { query: { staleTime: Infinity } }

export function useGame(team: string, series: string, game: number) {
  const q = useOneGame(team, series, game, once)
  return { pending: q.isPending, one: ok(q.data) }
}

export function useRound(team: string, series: string, game: number, round: number) {
  const q = useOneRound(team, series, game, round, once)
  return { pending: q.isPending, res: q.data, one: ok(q.data) }
}
