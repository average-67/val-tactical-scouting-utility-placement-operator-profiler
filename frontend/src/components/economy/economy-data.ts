import type { BuyKind, BuyShare, BuyStyle, BuyVs, Share } from '@/api/generated'
import { live, percentOf, solid } from '@/lib/stats/shapes'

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

export const BUYS = ['eco', 'half', 'full'] as const
export type Buy = (typeof BUYS)[number]

// Words for a buy inside a sentence ("On force buys").
const BUY_PLACE: Record<Buy, string> = { eco: 'save rounds', half: 'force buys', full: 'full buys' }

const pct = (s: Share) => (100 * s.count) / s.total

// 3x3 of the team's buy (rows) against the opponent's buy (columns); a missing pair is undefined.
export const buyGrid = (vs: BuyVs[]): (BuyVs | undefined)[][] =>
  BUYS.map((buy) => BUYS.map((against) => vs.find((v) => v.buy === buy && v.against === against)))

const TINT_FULL = 15 // percentage points from the league that give the darkest tint
const TINT_MAX = 75 // darkest tint, % of the colour

// How a cell is tinted: better than the league is positive, worse negative, by the gap in points.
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
  { key: 'won', label: 'Rounds won', verb: 'win rounds', unit: 'rounds' },
  { key: 'first_kill', label: 'First kill', verb: 'take the first kill', unit: 'rounds' },
  {
    key: 'early_plant',
    label: 'Plant in the first 40 s',
    verb: 'plant in the first 40 s',
    unit: 'attack rounds',
  },
  { key: 'operator', label: 'Operator bought', verb: 'buy an Operator', unit: 'rounds' },
] as const

type StyleKey = (typeof STYLE_ROWS)[number]['key']

// The one buy and metric where the team differs most from the league, as a sentence; undefined without a solid gap.
export function styleVerdict(style: BuyStyle[]): string | undefined {
  const found = style
    .flatMap((s) =>
      STYLE_ROWS.flatMap((r) => {
        const [mine, league] = [s[r.key as StyleKey], s[`league_${r.key}` as const]]
        if (!solid(mine) || !solid(league)) return []
        return [{ s, r, mine, league, gap: pct(mine) - pct(league) }]
      }),
    )
    .sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap))[0]
  if (!found || Math.abs(found.gap) < MIN_GAP) return undefined
  const { s, r, mine, league, gap } = found
  return `On ${BUY_PLACE[s.buy as Buy]} they ${r.verb} ${gap > 0 ? 'more' : 'less'} than the league: ${mine.count} of ${mine.total} (${percentOf(mine)}%), the league ${percentOf(league)}%.`
}
