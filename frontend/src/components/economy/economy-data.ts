import type { BuyKind, BuyShare, BuyStyle, BuyVs, Share } from '@/api/generated'
import { live, percentOf, solid } from '@/lib/stats/shapes'

export const BUY_FILL: Record<BuyKind, string> = {
  pistol: 'bg-chart-1',
  eco: 'bg-chart-2',
  half: 'bg-chart-3',
  full: 'bg-chart-4',
}

export const BUY_VERB: Record<string, string> = {
  eco: 'save',
  half: 'force-buy',
  full: 'full-buy',
}

const MIN_GAP = 5 // percentage points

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
export type Buy = (typeof BUYS)[number]

const BUY_PLACE: Record<Buy, string> = { eco: 'save rounds', half: 'force buys', full: 'full buys' }

const pct = (s: Share) => (100 * s.count) / s.total

// rows: the team's buy, columns: the opponent's; a missing pair is undefined
export const buyGrid = (vs: BuyVs[]): (BuyVs | undefined)[][] =>
  BUYS.map((buy) => BUYS.map((against) => vs.find((v) => v.buy === buy && v.against === against)))

const TINT_FULL = 15 // percentage points
const TINT_MAX = 75 // % of the colour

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
