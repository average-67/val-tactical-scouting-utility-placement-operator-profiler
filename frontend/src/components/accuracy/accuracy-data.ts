import { AccuracyResult, AccuracyUse, type AccuracyHabit, SampleUnit } from '@/api/generated'
import type { AccuracyRow } from '@/lib/stats/shapes'

export type CallRow = Omit<AccuracyRow, 'kind'> & { kind: string }

export const unitOf = (r: CallRow, on?: string) =>
  r.ours ? (on ?? 'tries') : r.sample_unit === SampleUnit.games ? 'maps' : (r.sample_unit ?? '')

export const habitRows = (habits: AccuracyHabit[]): CallRow[] =>
  habits.map((h) => ({
    kind: ['habit', h.habit, h.side].filter(Boolean).join('.'),
    ours: h.ours,
    guess: h.guess,
    sample: null,
    sample_unit: null,
    better: h.use === AccuracyUse.call && h.result === AccuracyResult.holds_up,
    result: h.result,
    use: h.use,
    strong_teams: h.strong_teams,
  }))

export const shown = (r: CallRow) => r.result !== 'too_few_games'

export const TABS = [
  { key: 'maps', mark: 'pin', label: 'Maps', to: '/teams/$team/maps' },
  { key: 'weapons', mark: 'scope', label: 'Weapons', to: '/teams/$team/operator' },
  { key: 'utility', mark: 'smoke', label: 'Utility', to: '/teams/$team/utility' },
  { key: 'habits', mark: 'crosshair', label: 'Habits', to: '/teams/$team/habits' },
  { key: 'economy', mark: 'credits', label: 'Economy', to: '/teams/$team/economy' },
  { key: 'players', mark: 'skull', label: 'Players', to: '/teams/$team/players' },
  { key: 'matchup', mark: 'shield', label: 'Head to head', to: '/teams/$team/matchup' },
  { key: 'report', mark: 'ban', label: 'Match report', to: '/teams/$team/report' },
] as const
type TabKey = (typeof TABS)[number]['key']

const TAB_OF: Record<string, TabKey> = {
  veto_first_ban: 'matchup',
  veto_pick: 'matchup',
  veto_decider: 'matchup',
  first_ban_in_event: 'maps',
  comp: 'maps',
  agent_pool_last20_on_map: 'maps',
  next_agent: 'maps',
  next_five: 'maps',
  protect_best_win_rate: 'maps',
  protect_most_played: 'maps',
  trait_survived_per_round: 'players',
  win_estimate: 'matchup',
  win_estimate_under_ready: 'matchup',
  round_chance: 'matchup',
  review_lines: 'report',
  counter_still_holds: 'habits',
  habit_light_buy_recent: 'habits',
  overview_economy: 'economy',
  overview_record: 'matchup',
  match_history: 'matchup',
  replay: 'matchup',
}

export const tabOfKind = (kind: string): TabKey =>
  TAB_OF[kind] ??
  (kind.startsWith('habit.')
    ? 'habits'
    : kind.startsWith('operator') || kind.startsWith('outlaw')
      ? 'weapons'
      : 'utility')

export function verdictOf(r: CallRow): { text: string; good: boolean } {
  const gap = r.ours && r.guess ? r.ours.count / r.ours.total - r.guess.count / r.guess.total : null
  if (r.better) {
    const little = gap !== null && Math.abs(gap) < 0.03
    return { text: little ? 'A little better than a guess' : 'Better than a guess', good: true }
  }
  if (gap === null) return { text: 'Not proven', good: false }
  const text =
    gap < -0.03 ? 'Worse than a guess' : gap > 0.03 ? 'Better, but not proven' : 'Same as a guess'
  return { text, good: false }
}

export const callsOf = (rows: CallRow[]) =>
  rows.toSorted((a, b) => Number(b.better) - Number(a.better))

export const usedAs = (rows: CallRow[], use: CallRow['use']) => rows.filter((r) => r.use === use)

export const tally = (rows: CallRow[]) => {
  const calls = callsOf(usedAs(rows, 'call'))
  return { good: calls.filter((r) => r.better).length, total: calls.length }
}
