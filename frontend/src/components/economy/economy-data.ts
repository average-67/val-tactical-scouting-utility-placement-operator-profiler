import type { BuyKind, BuyShare } from '@/api/generated'
import { percentOf, solid } from '@/lib/stats/shapes'

// Fill per buy kind, the same on every bar of the page.
export const BUY_FILL: Record<BuyKind, string> = {
  pistol: 'bg-chart-1',
  eco: 'bg-chart-2',
  half: 'bg-chart-3',
  full: 'bg-chart-4',
}

// What a coach calls each buy: eco is a save, half a force buy.
export const BUY_VERB: Record<string, string> = {
  eco: 'save',
  half: 'force-buy',
  full: 'full-buy',
}

const MIN_GAP = 5 // percentage points between the team and the league before it is a finding

// The team's buy on a side that differs most from the league, from rounds with a sample.
export function biggestGap(mix: BuyShare[]): BuyShare | undefined {
  const gap = (b: BuyShare) => Math.abs(percentOf(b.rounds) - percentOf(b.league))
  return mix
    .filter((b) => solid(b.rounds) && solid(b.league) && gap(b) >= MIN_GAP)
    .sort((a, b) => gap(b) - gap(a))[0]
}

export const moreThanLeague = (b: BuyShare) => percentOf(b.rounds) > percentOf(b.league)

// One side's rounds split over eco, half and full, in that order; empty without a sample.
export const sideMix = (mix: BuyShare[], side: BuyShare['side']): BuyShare[] =>
  (['eco', 'half', 'full'] as const).flatMap(
    (k) => mix.find((b) => b.side === side && b.buy === k) ?? [],
  )
