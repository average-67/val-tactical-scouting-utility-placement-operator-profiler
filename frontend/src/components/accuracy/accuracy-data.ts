import { AccuracyResult, type AccuracyHabit, SampleUnit } from '@/api/generated'
import type { AccuracyRow } from '@/lib/stats/shapes'

export type CallRow = Omit<AccuracyRow, 'kind'> & { kind: string }

/** What a test counted, after its number: its own tries, else the maps, teams or series read. */
export const unitOf = (r: CallRow, on?: string) =>
  r.ours ? (on ?? 'tries') : r.sample_unit === SampleUnit.games ? 'maps' : (r.sample_unit ?? '')

/** The habit tests as rows: a result, with no count of their own. */
export const habitRows = (habits: AccuracyHabit[]): CallRow[] =>
  habits.map((h) => ({
    kind: ['habit', h.habit, h.side].filter(Boolean).join('.'),
    ours: null,
    guess: null,
    sample: null,
    sample_unit: null,
    better: h.result === AccuracyResult.holds_up,
    result: h.result,
  }))

const HIDDEN = ['self_scout_utility', 'operator_kill_angle']
export const shown = (r: CallRow) => r.result !== 'too_few_games' && !HIDDEN.includes(r.kind)

export const TABS = [
  { key: 'maps', mark: 'pin', label: 'Maps', to: '/teams/$team/veto' },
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
  veto_first_ban: 'maps',
  veto_pick: 'maps',
  veto_decider: 'maps',
  first_ban_in_event: 'maps',
  comp: 'maps',
  agent_pool_last20_on_map: 'maps',
  protect_best_win_rate: 'maps',
  protect_most_played: 'maps',
  map_record_vs_overall: 'maps',
  trait_survived_per_round: 'players',
  win_estimate: 'matchup',
  win_estimate_under_ready: 'matchup',
  round_chance: 'matchup',
  review_lines: 'report',
  counter_still_holds: 'habits',
  habit_light_buy_recent: 'habits',
  habit_pace_attacker_across_events: 'habits',
  overview_economy_across_events: 'economy',
}

export const tabOfKind = (kind: string): TabKey =>
  TAB_OF[kind] ??
  (kind.startsWith('habit.')
    ? 'habits'
    : kind.startsWith('operator') || kind.startsWith('outlaw')
      ? 'weapons'
      : 'utility')

// a chance in percent is no call: it is neither right nor wrong
const CHANCES: string[] = ['win_estimate', 'win_estimate_under_ready', 'round_chance']
const isChance = (r: CallRow) => CHANCES.includes(r.kind)

export function verdictOf(r: CallRow): { text: string; good: boolean } {
  if (isChance(r)) return { text: 'A chance, not a call', good: false }
  if (r.better) return { text: 'Better than a guess', good: true }
  if (!r.ours || !r.guess) return { text: 'Not proven', good: false }
  const gap = r.ours.count / r.ours.total - r.guess.count / r.guess.total
  const text =
    gap < -0.03
      ? 'Worse than a guess'
      : gap > 0.03
        ? 'Not clearly better than a guess'
        : 'About the same as a guess'
  return { text, good: false }
}

/** The calls of a tab, the ones that beat the guess first. */
export const callsOf = (rows: CallRow[]) =>
  rows.filter((r) => !isChance(r)).toSorted((a, b) => Number(b.better) - Number(a.better))

export const tally = (rows: CallRow[]) => {
  const calls = callsOf(rows)
  return { good: calls.filter((r) => r.better).length, total: calls.length }
}
