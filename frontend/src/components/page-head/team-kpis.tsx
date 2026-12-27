import { Side, useOverview } from '@/api/generated'
import type { OverviewOut } from '@/api/generated'
import { ok } from '@/lib/query/api'
import { mapTotals } from '@/lib/stats/totals'
import { HeadKpis } from './head-kpis'

function record(o: OverviewOut, map?: string) {
  const { maps, rounds } = mapTotals(map ? o.maps.filter((m) => m.map === map) : o.maps)
  const on = (side: Side) => o.sides.find((s) => s.side === side)?.rounds ?? { count: 0, total: 0 }
  return [
    { label: 'Maps won', share: maps, unit: 'maps' },
    // the answer has no sides for one map
    ...(map
      ? [{ label: 'Rounds won', share: rounds, unit: 'rounds' }]
      : [
          { label: 'Attack rounds won', share: on(Side.attacker), unit: 'rounds' },
          { label: 'Defence rounds won', share: on(Side.defender), unit: 'rounds' },
        ]),
  ]
}

type TeamKpisProps = { team: string; window: string; map?: string; still?: boolean }

export function TeamKpis({ team, window, map, still }: TeamKpisProps) {
  const q = useOverview(team, { window })
  const o = ok(q.data)
  return (
    <HeadKpis
      still={still}
      pending={q.isPending}
      stale={q.isPlaceholderData}
      items={o && record(o, map)}
    />
  )
}
