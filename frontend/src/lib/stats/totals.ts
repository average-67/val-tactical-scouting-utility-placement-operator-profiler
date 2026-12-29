import type { Share } from '@/api/generated'
import { countText, sumShares } from '@/lib/stats/shapes'

export const mapWithMost = <T extends { map: string }>(
  rows: readonly T[] | undefined,
  score: (row: T) => number,
) => [...(rows ?? [])].sort((a, b) => score(b) - score(a))[0]?.map

type Row = { maps: Share; rounds: Share }

export const mapTotals = (rows: Row[]) => ({
  maps: sumShares(rows.map((m) => m.maps)),
  rounds: sumShares(rows.map((m) => m.rounds)),
})

export const roundsFact = (rounds: Share) => `${countText(rounds.total)} rounds`
