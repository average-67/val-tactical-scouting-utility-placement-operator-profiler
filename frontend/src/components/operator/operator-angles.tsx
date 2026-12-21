import type { KillAngle } from '@/api/generated'
import type { ArrowMark } from '@/components/map/map-arrows'
import { cellToUv } from '@/lib/map/layer'

const angleId = (a: KillAngle) => `${a.side}|${a.from_cell}|${a.to_cell}`

export function angleArrows(
  angles: KillAngle[],
  grid: number,
  active: (id: string) => boolean,
  onPick: (id: string) => void,
): ArrowMark[] {
  return angles.map((a) => ({
    id: angleId(a),
    from: cellToUv(a.from_cell, grid),
    to: cellToUv(a.to_cell, grid),
    count: a.kills.count,
    total: a.kills.total,
    label: `${a.kills.count}/${a.kills.total}`,
    title: `${a.kills.count}/${a.kills.total} kills from here to there, ${a.series} series`,
    on: active(angleId(a)),
    onPick,
  }))
}
