import type { OverviewOut, Share } from '@/api/generated'
import { solid, percentOf, sumShares } from '@/lib/stats/shapes'

export const strongestMap = (maps: OverviewOut['maps']) =>
  maps
    .filter((m) => solid(m.rounds) && percentOf(m.rounds) >= 55)
    .sort((a, b) => percentOf(b.rounds) - percentOf(a.rounds))[0]

export const mapWithMost = <T extends { map: string }>(
  rows: readonly T[] | undefined,
  score: (row: T) => number,
) => [...(rows ?? [])].sort((a, b) => score(b) - score(a))[0]?.map

type Row = { maps: Share; rounds: Share }

export const mapTotals = (rows: Row[]) => ({
  maps: sumShares(rows.map((m) => m.maps)),
  rounds: sumShares(rows.map((m) => m.rounds)),
})

export const roundsFact = (rounds: Share) => `${rounds.total} rounds`
