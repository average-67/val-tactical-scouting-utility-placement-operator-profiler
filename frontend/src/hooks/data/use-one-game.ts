import { useOneGame, useOneRound } from '@/api/generated'
import { ok } from '@/lib/query/api'

const once = { query: { staleTime: Infinity } }

export function useGame(team: string, series: string, game: number) {
  const q = useOneGame(team, series, game, once)
  return { pending: q.isPending, res: q.data, one: ok(q.data) }
}

type RoundAt = { team: string; series: string; game: number; round: number }

export function useRound({ team, series, game, round }: RoundAt, enabled = true) {
  const q = useOneRound(team, series, game, round, { query: { ...once.query, enabled } })
  return { pending: q.isPending, res: q.data, one: ok(q.data) }
}
