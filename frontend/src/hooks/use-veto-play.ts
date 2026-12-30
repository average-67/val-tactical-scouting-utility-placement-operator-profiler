import { useVeto, useVetoPlan, VetoWho } from '@/api/generated'
import { MAPS } from '@/lib/game/val-assets'
import { ok } from '@/lib/query/api'
import { splitCsv } from '@/lib/text/format'
import { inOurWords, seriesOf, turnsOf } from '@/lib/veto/room'
import { usePageSearch } from './use-teams'

export type VetoPlay = ReturnType<typeof useVetoPlay>

export function useVetoPlay(team: string, opponent = '', window?: string) {
  const { gone, first = VetoWho.team } = usePageSearch()
  const taken = splitCsv(gone).filter((m) => MAPS.has(m))
  const [one, two] = first === VetoWho.team ? [team, opponent] : [opponent, team]
  const on = { query: { enabled: !!opponent } }
  const start = useVetoPlan(team, { opponent, window, gone: [] }, on)
  const now = useVetoPlan(one, { opponent: two, window, gone: taken }, on)
  const ours = useVeto(team, { window }, on)
  const theirs = useVeto(opponent, { window }, on)
  const plan = ok(now.data)
  const own = ok(ours.data)
  const { pool: inPlay, readiness = [] } = ok(start.data) ?? {}
  const pool = (inPlay?.length ? inPlay : own?.pool) ?? []
  const turns = turnsOf(pool, taken, first)
  const order = inOurWords(plan?.order, first)
  return {
    pending: [start, ours, theirs].some((q) => q.isPending),
    failed: !!now.data && now.data.status !== 200,
    first,
    gone: taken,
    pool,
    plan,
    turns,
    order,
    series: seriesOf(turns, order),
    ours: own?.maps ?? [],
    theirs: ok(theirs.data)?.maps ?? [],
    notes: readiness,
  }
}
