import type { Share } from '@/api/generated'
import { placeAt } from '@/lib/game/callouts'

// `place`: its name when known; otherwise the nearest named place
export type HeatSpot = { u: number; v: number; count: number; place?: string }
export type HeatPlace = { name: string; share: Share }

// one square per place on the grid, rows of the same square added up, busiest first
export function heatCells(rows: HeatSpot[]): HeatSpot[] {
  const by = new Map<string, HeatSpot>()
  for (const r of rows) {
    const key = `${r.u}|${r.v}`
    by.set(key, { ...r, count: (by.get(key)?.count ?? 0) + r.count })
  }
  return [...by.values()].filter((r) => r.count > 0).sort((a, b) => b.count - a.count)
}

// The squares summed by the named place they are nearest to, busiest first.
export function heatPlaces(map: string, cells: HeatSpot[], limit = 8): HeatPlace[] {
  const total = cells.reduce((n, c) => n + c.count, 0)
  const by = new Map<string, number>()
  for (const c of cells) {
    const name = c.place ?? placeAt(map, c.u, c.v)
    by.set(name, (by.get(name) ?? 0) + c.count)
  }
  return [...by]
    .map(([name, count]) => ({ name, share: { count, total } }))
    .sort((a, b) => b.share.count - a.share.count || a.name.localeCompare(b.name))
    .slice(0, limit)
}
