import type { BuyKind, BuyShare, BuyStyle, BuyVs } from '@/api/generated'
import { live, pct, percentOf, solid } from '@/lib/stats/shapes'

export const BUY_FILL: Record<BuyKind, string> = {
  pistol: 'bg-chart-1',
  eco: 'bg-chart-5',
  half: 'bg-chart-3',
  full: 'bg-chart-2 in-data-[theme=light]:bg-chart-4',
}

export const BUY_LIMIT: Record<Exclude<BuyKind, 'pistol'>, string> = {
  eco: 'Team loadout under 10,000 credits',
  half: 'Team loadout of 10,000 to 19,999 credits',
  full: 'Team loadout of 20,000 credits or more',
}

export const BUY_VERB: Record<string, string> = {
  eco: 'save',
  half: 'force-buy',
  full: 'full-buy',
}

export const MIN_GAP = 5 // percentage points

export function biggestGap(mix: BuyShare[]): BuyShare | undefined {
  const gap = (b: BuyShare) => Math.abs(percentOf(b.rounds) - percentOf(b.league))
  return mix
    .filter((b) => solid(b.rounds) && solid(b.league) && gap(b) >= MIN_GAP)
    .sort((a, b) => gap(b) - gap(a))[0]
}

export const moreThanLeague = (b: BuyShare) => percentOf(b.rounds) > percentOf(b.league)

export const sideMix = (mix: BuyShare[], side: BuyShare['side']): BuyShare[] =>
  (['eco', 'half', 'full'] as const).flatMap(
    (k) => mix.find((b) => b.side === side && b.buy === k) ?? [],
  )

export const BUYS = ['eco', 'half', 'full'] as const

export const BUY_GUN = { eco: 'classic', half: 'spectre', full: 'vandal' } as const

// rows: the team's buy, columns: the opponent's; a missing pair is undefined
export const buyGrid = (vs: BuyVs[]): (BuyVs | undefined)[][] =>
  BUYS.map((buy) => BUYS.map((against) => vs.find((v) => v.buy === buy && v.against === against)))

const TINT_FULL = 15 // percentage points
export const TINT_MAX = 45 // % of the colour

export function vsTint(
  c: BuyVs,
): { tone: 'positive' | 'negative'; mix: number; diff: number } | null {
  if (!live(c.won) || !live(c.league)) return null
  const diff = Math.round(pct(c.won) - pct(c.league))
  return {
    tone: diff >= 0 ? 'positive' : 'negative',
    mix: Math.round(Math.min(1, Math.abs(diff) / TINT_FULL) * TINT_MAX),
    diff,
  }
}

export const STYLE_ROWS = [
  { key: 'won', label: 'Rounds won', unit: 'rounds' },
  { key: 'first_kill', label: 'First kill', unit: 'rounds' },
  { key: 'early_plant', label: 'Plant in the first 40 s', unit: 'attack rounds' },
  { key: 'operator', label: 'Operator bought', unit: 'rounds' },
] as const

const STYLE_GAP = 1

export function styleEnds(style: BuyStyle[]) {
  const gaps = style
    .flatMap((s) =>
      STYLE_ROWS.flatMap(({ key }) => {
        const [mine, league] = [s[key], s[`league_${key}` as const]]
        if (key === 'operator' || !solid(mine) || !solid(league)) return []
        return [{ buy: s.buy, key, gap: pct(mine) - pct(league) }]
      }),
    )
    .sort((a, b) => b.gap - a.gap)
  const [best, worst] = [gaps[0], gaps.at(-1)]
  return {
    best: best && best.gap >= STYLE_GAP ? best : undefined,
    worst: worst && worst.gap <= -STYLE_GAP ? worst : undefined,
  }
}
