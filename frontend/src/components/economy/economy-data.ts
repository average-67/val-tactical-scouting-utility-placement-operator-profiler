import type { BuyKind, BuyShare, BuyStyle, BuyVs } from '@/api/generated'
import { pct, percentOf, solid } from '@/lib/stats/shapes'

type Buy = Exclude<BuyKind, 'pistol'>

export const BUY_LOOK: Record<Buy, string> = {
  eco: 'text-(--kind-flash)',
  half: 'text-chart-3',
  full: 'text-chart-2 in-data-[theme=light]:text-chart-4',
}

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

export const MIN_GAP = 5 // percentage points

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

// rows: the team's buy, columns: the opponent's; a missing pair is undefined
export const buyGrid = (vs: BuyVs[]): (BuyVs | undefined)[][] =>
  BUYS.map((buy) => BUYS.map((against) => vs.find((v) => v.buy === buy && v.against === against)))

export const STYLE_ROWS = [
  { key: 'won', label: 'Rounds won', unit: 'rounds', fill: 'bg-(--kind-smoke)' },
  { key: 'first_kill', label: 'First kill', unit: 'rounds', fill: 'bg-(--kind-wall)' },
  {
    key: 'early_plant',
    label: 'Plant in the first 40 s',
    unit: 'attack rounds',
    fill: 'bg-(--kind-stall)',
  },
] as const

const STYLE_GAP = 1

type Gap = { buy: string; key: string; gap: number }
export type Ends = { best?: Gap; worst?: Gap }

function endsOf(found: Gap[]): Ends {
  const gaps = found.toSorted((a, b) => b.gap - a.gap)
  const [best, worst] = [gaps[0], gaps.at(-1)]
  return {
    best: best && best.gap >= STYLE_GAP ? best : undefined,
    worst: worst && worst.gap <= -STYLE_GAP ? worst : undefined,
  }
}

export const styleEnds = (style: BuyStyle[]) =>
  endsOf(
    style.flatMap((s) =>
      STYLE_ROWS.flatMap(({ key }) => {
        const [mine, league] = [s[key], s[`league_${key}` as const]]
        if (!solid(mine) || !solid(league)) return []
        return [{ buy: s.buy, key, gap: pct(mine) - pct(league) }]
      }),
    ),
  )

const END_WORDS = {
  best: 'Their best against the league.',
  worst: 'Their worst against the league.',
} as const
export type End = keyof typeof END_WORDS

export function endAt(ends: Ends, buy: string, key: string) {
  const at = (['best', 'worst'] as const).find((e) => ends[e]?.buy === buy && ends[e]?.key === key)
  return { end: at, hint: at && END_WORDS[at] }
}
