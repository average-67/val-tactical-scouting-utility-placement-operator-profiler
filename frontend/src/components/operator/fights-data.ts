import type { FightCell, FightKind, Side } from '@/api/generated'
import type { MapPoint } from '@/components/map/map-view'

export const FIGHT_LIMIT = 8

// The side's marks for one kind, most first and cut to the limit; one id per cell.
export function fightMarks(cells: FightCell[], side: Side, kind: FightKind): FightCell[] {
  return cells
    .filter((c) => c.side === side && c.kind === kind && c.count.count > 0)
    .sort((a, b) => b.count.count - a.count.count || a.cell - b.cell)
    .slice(0, FIGHT_LIMIT)
}

export const fightId = (c: FightCell) => `${c.cell}-${c.side}-${c.kind}`

export const fightPoint = (c: FightCell): MapPoint => ({
  id: fightId(c),
  u: c.u,
  v: c.v,
  weight: c.count.count,
  side: c.side,
  label: c.callout ?? 'Open ground',
  rate: c.count,
})
