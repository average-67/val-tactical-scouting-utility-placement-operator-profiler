import { type HistoryMap, RoundWinner, type Share } from '@/api/generated'

export const HALF = 12

export function roundShares(maps: Pick<HistoryMap, 'rounds'>[]): Share[] {
  const out = Array.from({ length: 2 * HALF }, () => ({ count: 0, total: 0 }))
  for (const r of maps.flatMap((m) => m.rounds)) {
    const at = out[r.number - 1]
    if (!at) continue
    at.total += 1
    if (r.winner === RoundWinner.team) at.count += 1
  }
  return out
}
