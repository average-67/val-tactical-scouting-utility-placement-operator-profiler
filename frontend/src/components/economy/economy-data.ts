import type { BuyKind, BuyShare, BuyVs } from '@/api/generated'
import { percentOf, solid } from '@/lib/stats/shapes'

type Buy = Exclude<BuyKind, 'pistol'>

export const BUY_FILL: Record<Buy, string> = {
  eco: 'bg-(--kind-flash)',
  half: 'bg-chart-3',
  full: 'bg-chart-2 in-data-[theme=light]:bg-chart-4',
}

export const BUY_LIMIT: Record<Buy, string> = {
  eco: 'Team loadout under 10,000 credits',
  half: 'Team loadout of 10,000 to 19,999 credits',
  full: 'Team loadout of 20,000 credits or more',
}

export const BUY_VERB: Record<string, string> = {
  eco: 'save',
  half: 'force-buy',
  full: 'full-buy',
}

const MIN_GAP = 5

export function biggestGap(mix: BuyShare[]): BuyShare | undefined {
  const gap = (b: BuyShare) => Math.abs(percentOf(b.rounds) - percentOf(b.league))
  return mix
    .filter((b) => solid(b.rounds) && solid(b.league) && gap(b) >= MIN_GAP)
    .sort((a, b) => gap(b) - gap(a))[0]
}

export const moreThanLeague = (b: BuyShare) => percentOf(b.rounds) > percentOf(b.league)

export const BUYS = ['eco', 'half', 'full'] as const

export const sideMix = (mix: BuyShare[], side: BuyShare['side']) =>
  BUYS.flatMap((buy) => {
    const found = mix.find((b) => b.side === side && b.buy === buy)
    return found ? [{ ...found, buy }] : []
  })

export const BUY_GUN = { eco: 'classic', half: 'spectre', full: 'vandal' } as const

export const buyGrid = (vs: BuyVs[]): (BuyVs | undefined)[][] =>
  BUYS.map((buy) => BUYS.map((against) => vs.find((v) => v.buy === buy && v.against === against)))

export const STYLE_ROWS = [
  { key: 'won', label: 'Rounds won', unit: 'rounds' },
  { key: 'first_kill', label: 'First kill', unit: 'rounds' },
  {
    key: 'early_plant',
    label: 'Plant in the first 40 s',
    unit: 'attack rounds',
  },
] as const
