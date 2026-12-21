import type { AccuracyRow } from '@/lib/stats/shapes'

// The one weapon a call is about, when its kind names it; else no icon.
export const kindWeapon = (kind: string): 'operator' | 'outlaw' | undefined =>
  kind.startsWith('operator') ? 'operator' : kind.startsWith('outlaw') ? 'outlaw' : undefined

// A rate test carries no hit count: ours and the guess are both null.
export const isRateTest = (r: AccuracyRow) => !r.ours || !r.guess

export const rateSample = (r: AccuracyRow) =>
  r.maps
    ? `${r.maps.toLocaleString('en-US')} maps`
    : r.teams
      ? `${r.teams} teams`
      : r.series
        ? `${r.series} series`
        : undefined

// Calls the page never shows, whatever their result.
const HIDDEN = ['self_scout_utility', 'operator_kill_angle']
export const shown = (r: AccuracyRow) => r.result !== 'too_few_games' && !HIDDEN.includes(r.kind)

// The tab a call appears on; the data does not say, so it is set here.
export const TABS = [
  { key: 'maps', label: 'Maps', to: '/teams/$team/veto' },
  { key: 'weapons', label: 'Weapons', to: '/teams/$team/operator' },
  { key: 'utility', label: 'Utility', to: '/teams/$team/utility' },
  { key: 'habits', label: 'Habits', to: '/teams/$team/habits' },
  { key: 'economy', label: 'Economy', to: '/teams/$team/economy' },
  { key: 'players', label: 'Players', to: '/teams/$team/players' },
  { key: 'matchup', label: 'Head to head', to: '/teams/$team/matchup' },
  { key: 'report', label: 'Match report', to: '/teams/$team/report' },
] as const
export type TabKey = (typeof TABS)[number]['key']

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
  (kind.startsWith('operator') || kind.startsWith('outlaw')
    ? 'weapons'
    : // spots_*, aim, smokes, flashes, next spot, stacked utility
      'utility')

// What the call says, in one plain sentence.
export const SAYS: Record<string, string> = {
  veto_first_ban: 'Which map a team bans first.',
  veto_pick: 'Which map a team picks.',
  veto_decider: 'Which map is left as the decider.',
  first_ban_in_event: 'The map a team bans first, from its earlier series in the same event.',
  comp: 'The agents a team plays on a map.',
  agent_pool_last20_on_map: 'Which agents a team plays on a map, from its last 20 games there.',
  protect_best_win_rate: 'The map their first ban protects: the one they win most on.',
  protect_most_played: 'The map their first ban protects: the one they play most.',
  map_record_vs_overall: 'A team wins a map more or less often than overall.',
  trait_survived_per_round: 'Which players live through a round most often.',
  win_estimate: 'Who wins the match.',
  win_estimate_under_ready: 'Who wins the match, early in a series.',
  round_chance: 'Who wins the round.',
  review_lines: 'The lines on the match report hold in the next series.',
  counter_still_holds: 'An answer to a habit still works later.',
  habit_light_buy_recent: 'A team makes a light buy after a lost pistol round.',
  habit_pace_attacker_across_events: 'How fast a team attacks, from one event to the next.',
  overview_economy_across_events: 'The buys a team makes, from one event to the next.',
  spots_own: 'Where a team throws its utility.',
  spots_standard: 'Where most teams throw utility on the map.',
  spots_player: 'Where each player throws utility.',
  spots_player_placeable: 'Where each player places traps and turrets.',
  spots_concentration: 'How tightly a team uses one spot.',
  spots_own_across_events: 'Where a team throws utility, from one event to the next.',
  spots_standard_across_events: 'Where most teams throw utility, from one event to the next.',
  aim_direction: 'Which way a spot is thrown.',
  utility_hit_cells: 'Which map cells utility hits.',
  utility_next_spot: 'The next spot a team throws utility.',
  sentinel_utility_next_spot: 'The next spot a sentinel throws utility.',
  stacked_placeables: 'Several traps or turrets stacked on defence.',
  smoke_by_window: 'How soon the first smoke goes out.',
  wall_flash_combo: 'A flash thrown with a wall.',
  flash_combos: 'A flash thrown with a wall or a smoke.',
  flash_chain: 'Two flashes in a row.',
  operator_hold: 'Who holds the Operator.',
  operator_agent: 'Which agent holds the Operator.',
  operator_holder_agent: 'Which agent holds the Operator, by agent.',
  outlaw_holder_agent: 'Which agent holds the Outlaw, by agent.',
  operator_timing_windows: 'When the Operator moves forward.',
  operator_holder_at_agent_select: 'Who holds the Operator, once agents are picked.',
  operator_hold_by_buy: 'How often the Operator is bought, by buy.',
  operator_setup_cell: 'Where the Operator stands on defence.',
  operator_forward_share: 'How far forward the Operator plays.',
  operator_holder_forward_share: 'How far forward the Operator holder plays.',
  operator_possession_shift: 'The Operator changing hands.',
}

// The verdict in plain words; a call that did not beat a guess is told apart from one below it.
export function verdictOf(r: AccuracyRow): { text: string; good: boolean } {
  if (r.better) return { text: 'Better than a guess', good: true }
  const gap = r.ours && r.guess ? r.ours.count / r.ours.total - r.guess.count / r.guess.total : 0
  const text =
    gap < -0.03
      ? 'Worse than a guess'
      : gap > 0.03
        ? 'Not clearly better than a guess'
        : 'About the same as a guess'
  return { text, good: false }
}
