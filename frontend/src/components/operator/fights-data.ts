import type { FightCell, FightKind, GunRange, Side } from '@/api/generated'
import type { Line } from '@/components/shared/layout'
import { shareText, sumShares } from '@/lib/stats/shapes'
import { capitalise, mapTitle } from '@/lib/text/format'
import type { MapPoint } from '@/components/map/map-view'

const FIGHT_LIMIT = 10

type Pick = { side?: Side; kind: FightKind; weapon?: string }

const of = (cells: FightCell[], { side, kind }: Pick) =>
  cells.filter((c) => (!side || c.side === side) && c.kind === kind && c.count.count > 0)

export const fightMarks = (cells: FightCell[], pick: Pick): FightCell[] =>
  of(cells, pick)
    .filter((c) => c.weapon === (pick.weapon ?? null))
    .sort((a, b) => b.count.count - a.count.count || a.cell - b.cell)
    .slice(0, FIGHT_LIMIT)

export type GunUse = { gun: string; kills: number; by?: { player: string; agent: string } }

function gunHand(cells: FightCell[], gun: string): GunUse['by'] {
  const by = new Map<string, { player: string; agent: string; n: number }>()
  for (const c of cells)
    if (c.weapon === gun && c.kind === 'kill')
      for (const b of c.by) by.set(b.player, { ...b, n: (by.get(b.player)?.n ?? 0) + b.count })
  return [...by.values()].sort((a, b) => b.n - a.n)[0]
}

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

export const allKills = (kills: GunUse[]) => kills.reduce((n, k) => n + k.kills, 0)

export function gunLine(
  kills: GunUse[],
  gun: string | undefined,
  map: string,
  ranges: GunRange[],
): Line | undefined {
  const at = gun ? kills.findIndex((k) => k.gun === gun) : 0
  const k = kills[at]
  if (!k?.kills) return undefined
  const close = sumShares(ranges.filter((r) => r.weapon === k.gun).map((r) => r.close))
  return {
    lead: `The ${capitalise(k.gun)} is their ${at === 0 ? 'main' : `number ${at + 1}`} gun on ${mapTitle(map)}.`,
    rest: `${shareText({ count: k.kills, total: allKills(kills) }, 'gun kills')}.${close.total ? ` From under 15 m: ${shareText(close, 'kills')}.` : ''}`,
  }
}

// The API lists only each gun's 8 busiest places, so a gun can be missing here: never say "mostly" unless one has half or more.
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
