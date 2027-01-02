import type { Share, Side } from '@/api/generated'
import { placeAt } from '@/lib/game/callouts'
import { capitalise } from '@/lib/text/format'

export type HeatSpot = { u: number; v: number; count: number; place?: string }
type HeatPlace = { name: string; share: Share }
type HeatRow = HeatSpot & { side?: Side; agent?: string; ability?: string; player?: string }

const nameOf = (map: string, c: HeatSpot) => c.place ?? placeAt(map, c.u, c.v)

function topOf(rows: HeatRow[], keyOf: (r: HeatRow) => string) {
  const by = new Map<string, { row: HeatRow; count: number }>()
  for (const row of rows) {
    const so = by.get(keyOf(row))
    by.set(keyOf(row), { row: so?.row ?? row, count: (so?.count ?? 0) + row.count })
  }
  return [...by.values()].reduce((a, b) => (b.count > a.count ? b : a)).row
}

export function heatCells(rows: HeatSpot[]): HeatSpot[] {
  const by = new Map<string, HeatSpot>()
  for (const r of rows) {
    const key = `${r.u}|${r.v}`
    by.set(key, { ...r, count: (by.get(key)?.count ?? 0) + r.count })
  }
  return [...by.values()].filter((r) => r.count > 0).sort((a, b) => b.count - a.count)
}

export function heatPlaces(map: string, cells: HeatSpot[], limit = 8): HeatPlace[] {
  const total = cells.reduce((n, c) => n + c.count, 0)
  const by = new Map<string, number>()
  for (const c of cells) {
    const name = nameOf(map, c)
    by.set(name, (by.get(name) ?? 0) + c.count)
  }
  return [...by]
    .map(([name, count]) => ({ name, share: { count, total } }))
    .sort((a, b) => b.share.count - a.share.count || a.name.localeCompare(b.name))
    .slice(0, limit)
}

export const heatFaces = (map: string, rows: HeatRow[], limit = 8) =>
  heatPlaces(map, rows, limit).map(({ name, share }) => {
    const here = rows.filter((r) => nameOf(map, r) === name)
    const { u, v } = topOf(here, (r) => `${r.u}|${r.v}`)
    const { side, agent, ability, player } = topOf(here, (r) =>
      [r.side, r.agent, r.ability, r.player].join('|'),
    )
    return {
      id: name,
      label: name,
      u,
      v,
      weight: 1,
      rate: share,
      side,
      agent: agent && capitalise(agent),
      ability,
      tag: player,
    }
  })
