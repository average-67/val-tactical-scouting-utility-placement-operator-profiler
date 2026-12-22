import type { FightCell, FightKind, Side } from '@/api/generated'
import type { MapPoint } from '@/components/map/map-view'

export const FIGHT_LIMIT = 10
export const GUN_LIMIT = 8

// no side: both
type Pick = { side?: Side; kind: FightKind; weapon?: string }

const of = (cells: FightCell[], { side, kind }: Pick) =>
  cells.filter((c) => (!side || c.side === side) && c.kind === kind && c.count.count > 0)

// The side's marks for one kind and gun (none: every gun together), most first, cut to the limit.
export const fightMarks = (cells: FightCell[], pick: Pick): FightCell[] =>
  of(cells, pick)
    .filter((c) => c.weapon === (pick.weapon ?? null))
    .sort((a, b) => b.count.count - a.count.count || a.cell - b.cell)
    .slice(0, FIGHT_LIMIT)

// The guns with a mark on this side and kind, most used first (a gun's total is all its kills).
export function fightGuns(cells: FightCell[], pick: Pick): string[] {
  const total = new Map<string, number>()
  for (const c of of(cells, pick)) if (c.weapon) total.set(c.weapon, c.count.total)
  return [...total]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, GUN_LIMIT)
    .map(([w]) => w)
}

export type GunUse = { gun: string; kills: number; by?: { player: string; agent: string } }

// who made most of a gun's kills in the places listed
function gunHand(cells: FightCell[], gun: string): GunUse['by'] {
  const by = new Map<string, { player: string; agent: string; n: number }>()
  for (const c of cells)
    if (c.weapon === gun && c.kind === 'kill')
      for (const b of c.by) by.set(b.player, { ...b, n: (by.get(b.player)?.n ?? 0) + b.count })
  return [...by.values()].sort((a, b) => b.n - a.n)[0]
}

// Every gun they killed with here, both sides together, most kills first; the Operator is always
// there, it is the page's gun.
export function gunKills(cells: FightCell[]): GunUse[] {
  const bySide = new Map(
    cells
      .filter((c) => c.weapon && c.weapon !== 'ability' && c.kind === 'kill')
      .map((c) => [`${c.weapon}|${c.side}`, c]),
  )
  const kills = new Map<string, number>([['operator', 0]])
  for (const c of bySide.values()) kills.set(c.weapon!, (kills.get(c.weapon!) ?? 0) + c.count.total)
  return [...kills]
    .map(([gun, n]) => ({ gun, kills: n, by: gunHand(cells, gun) }))
    .sort((a, b) => b.kills - a.kills || a.gun.localeCompare(b.gun))
}

// The guns behind one mark, most first. The API lists each gun's 8 busiest places only, so a gun
// can be missing here: counts are shown as they are, never "mostly", unless one has half or more.
export const gunsAt = (cells: FightCell[], at: FightCell) =>
  cells
    .filter((c) => c.weapon && c.callout === at.callout && c.side === at.side && c.kind === at.kind)
    .sort((a, b) => b.count.count - a.count.count)

export const fightId = (c: FightCell) => `${c.cell}-${c.side}-${c.kind}`

export function fightPoint(cells: FightCell[], c: FightCell): MapPoint {
  const top = c.weapon ? c : gunsAt(cells, c)[0]
  return {
    id: fightId(c),
    u: c.u,
    v: c.v,
    weight: c.count.count,
    side: c.side,
    agent: c.by[0]?.agent || undefined,
    tag: c.by[0]?.player,
    weapon: top && top.count.count * 2 >= c.count.count ? (top.weapon ?? undefined) : undefined,
    label: c.callout ?? 'Open ground',
    rate: c.count,
  }
}
