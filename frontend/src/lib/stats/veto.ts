import type { Evidence, Rate, Suggestion } from '@/api/generated'
import { VetoAction, VetoWho } from '@/api/generated'
import { live } from '@/lib/stats/rate'

export const EVIDENCE: Record<Evidence, string> = {
  repeats: 'Habit, tested',
  history: 'From past vetoes',
  estimated: 'Estimated',
  untested: 'Not tested',
}

export type Protect = 'more' | 'less' | 'same' | 'open'

const known = (r: Rate | null | undefined): r is Rate & { low: number; high: number } =>
  !!r && live(r) && !r.thin && r.low !== null && r.high !== null

export function protectVerdict(s: Pick<Suggestion, 'rate' | 'league'>): Protect {
  const { rate, league } = s
  if (!known(rate) || !known(league)) return 'open'
  if (rate.low > league.high) return 'more'
  if (rate.high < league.low) return 'less'
  return 'same'
}

export function protectLead(
  rows: { map: string; verdict: Protect }[],
  title: (map: string) => string,
): string {
  const more = [...new Set(rows.filter((r) => r.verdict === 'more').map((r) => title(r.map)))]
  if (more.length > 0) return `Expect ${more.join(' and ')} to be banned first.`
  if (rows.some((r) => r.verdict === 'same' || r.verdict === 'less'))
    return 'Opponents do not single out your best maps for the first ban.'
  return 'Too few series to say which of your maps get banned first.'
}

export const PROTECT_WORD: Record<Protect, string> = {
  more: 'Banned first more often than the league',
  less: 'Banned first less often than the league',
  same: 'About as often as the league',
  open: 'Too few series for a verdict',
}

export const WHY_WORD: Record<string, string> = {
  best_win_rate: 'Your best map',
  most_played: 'Your most played map',
}

export function stepLabel(action: VetoAction, who: VetoWho): string {
  if (action === VetoAction.decider) return 'Decider'
  return `${who === VetoWho.team ? 'Your' : 'Their'} ${action}`
}
