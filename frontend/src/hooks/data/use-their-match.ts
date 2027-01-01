import { type HistorySeries, useHistory } from '@/api/generated'
import { ALL_GAMES } from '@/lib/nav/window'
import { ok } from '@/lib/query/api'

export function useTheirMatch(s: HistorySeries, team: string) {
  const q = useHistory(s.opponent, { window: ALL_GAMES, opponent: team })
  return { pending: q.isPending, s: ok(q.data)?.matches.find((m) => m.key === s.key) }
}
