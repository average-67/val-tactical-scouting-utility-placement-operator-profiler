import type { MapLayer, SheetMap, Share } from '@/api/generated'
import { MIN_HELD } from '@/lib/game/weapons/weapons'
import { cellToUv } from '@/lib/map/layer'
import { percentOf, solid, sumShares } from '@/lib/stats/shapes'

const byRatioDesc = (a: Share, b: Share) => b.count / b.total - a.count / a.total

const likeliestBan = (maps: SheetMap[]) =>
  [...maps]
    .flatMap((m) =>
      m.veto && solid(m.veto.bans) && m.veto.bans.count >= 2 ? [{ ...m, veto: m.veto }] : [],
    )
    .sort((a, b) => b.veto.bans.count - a.veto.bans.count)[0]

const bestBy = (maps: SheetMap[], rateOf: (m: SheetMap) => Share) =>
  [...maps]
    .filter((m) => solid(rateOf(m)))
    .sort((a, b) => percentOf(rateOf(b)) - percentOf(rateOf(a)))[0]

const topSetup = (maps: SheetMap[]) =>
  maps
    .flatMap((m) => m.defaults.map((d) => ({ map: m.map, ...d })))
    .filter((d) => solid(d.rounds))
    .sort((a, b) => byRatioDesc(a.rounds, b.rounds))[0]

const topOperator = (maps: SheetMap[]) =>
  maps
    .flatMap((m) => {
      const hold = m.operator.hold
      return hold && solid(hold) && hold.count >= MIN_HELD ? [{ ...m, hold }] : []
    })
    .sort((a, b) => byRatioDesc(a.hold, b.hold))[0]

const firstHit = (maps: SheetMap[]) =>
  maps
    .flatMap((m) => m.counters.map((c) => ({ ...c, map: m.map })))
    .filter((c) => c.clear_with.length > 0 && solid(c.hit))[0]

const operatorRounds = (maps: SheetMap[]) =>
  sumShares(maps.flatMap((m) => (m.operator.hold ? [m.operator.hold] : [])))

export function sheetPicks(maps: SheetMap[]) {
  return {
    rounds: operatorRounds(maps),
    likelyBan: likeliestBan(maps),
    bestPlant: bestBy(maps, (m) => m.post_plant.rate),
    bestPistol: bestBy(maps, (m) => m.pistol.rate),
    top: topSetup(maps),
    operator: topOperator(maps),
    hit: firstHit(maps),
  }
}

export type SheetPicks = ReturnType<typeof sheetPicks>

export function operatorSpot(layer: MapLayer | undefined) {
  if (!layer) return undefined
  const at = layer.columns.indexOf('cell')
  const c = layer.columns.indexOf('count')
  const sum = new Map<number, number>()
  for (const r of layer.rows) sum.set(r[at], (sum.get(r[at]) ?? 0) + r[c])
  const best = [...sum].sort((a, b) => b[1] - a[1])[0]
  return best && cellToUv(best[0], layer.grid)
}
