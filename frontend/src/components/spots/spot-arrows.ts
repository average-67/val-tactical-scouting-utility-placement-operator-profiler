import type { Spot } from '@/api/generated'
import type { ArrowMark } from '@/components/map/map-arrows'
import { abilityTitle, cellToUv } from '@/lib/map/layer'
import { spotId } from './spots-data'

// An aim arrow from the spot to the place the mean aim points at (opacity and width follow the
// casts aimed alike), and for a straight wall the estimated line along that aim.
export function spotArrows(
  spots: Spot[],
  grid: number | undefined,
  active: (id: string) => boolean,
): ArrowMark[] {
  return spots.flatMap((s) => {
    const a = s.aim
    if (!a) return []
    const id = spotId(s)
    const from = cellToUv(s.cell, grid)
    const name = abilityTitle(s.ability)
    const out: ArrowMark[] = []
    if (a.to_cell != null)
      out.push({
        id: `aim|${id}`,
        from,
        to: cellToUv(a.to_cell, grid),
        count: a.within.count,
        total: a.within.total,
        title: `${name}: ${a.within.count}/${a.within.total} casts aimed alike${a.toward ? ` toward ${a.toward}` : ''}`,
        on: active(id),
      })
    if (a.wall)
      out.push({
        id: `wall|${id}`,
        from: cellToUv(a.wall.from_cell, grid),
        to: cellToUv(a.wall.end_cell, grid),
        count: 0,
        total: 0,
        wall: true,
        title: `${name}: estimated wall, ${a.wall.length_m} m along the aim`,
        on: active(id),
      })
    return out
  })
}
