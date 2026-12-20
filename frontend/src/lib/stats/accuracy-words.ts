import { percentOf, type AccuracyRow, type HoldsStatus, type Share } from '@/lib/stats/shapes'

export const STATUS_WORDS: Record<HoldsStatus, string> = {
  holds_up: 'Holds up',
  record_only: 'History only',
  too_few_games: 'Too few games',
}

// Plain-words kind per call; unknown kinds fall back to the kind with spaces.
export const KIND_WORDS: Record<string, string> = {
  veto_first_ban: 'Veto order: first ban',
  veto_pick: 'Veto order: pick',
  veto_decider: 'Veto order: decider',
  first_ban_in_event: 'First ban, later in the same event',
  comp: 'Top comp on a map',
  spots_own: 'Their habit spots',
  spots_standard: 'League-standard spots',
  spots_player: 'Their spots, by player',
  spots_player_placeable: 'Their placed utility, by player',
  spots_concentration: 'How tightly they use one spot',
  spots_own_across_events: 'Their spots, across events',
  spots_standard_across_events: 'League-standard spots, across events',
  counter_still_holds: 'Counter still holds',
  aim_direction: 'Which way a spot is thrown',
  review_lines: 'The sheet lines on the next series',
  agent_pool_last20_on_map: 'Agents on a map, from the last 20 games',
  trait_survived_per_round: 'Who survives a round',
  operator_hold: 'Who holds the Operator',
  operator_agent: 'Which agent holds the Operator',
  operator_holder_agent: 'Operator holder, by agent',
  outlaw_holder_agent: 'Outlaw holder, by agent',
  operator_timing_windows: 'When the Operator moves forward',
  protect_best_win_rate: 'The map their first ban protects (best win rate)',
  protect_most_played: 'The map their first ban protects (most played)',
  round_chance: 'Chance to win the round',
  win_estimate: 'Chance to win the match',
  win_estimate_under_ready: 'Chance to win the match, early in a series',
  habit_light_buy_recent: 'Light buy after a lost pistol',
  habit_pace_attacker_across_events: 'Attack pace, across events',
  overview_economy_across_events: 'Rounds by buy, across events',
  operator_holder_at_agent_select: 'Who holds the Operator once agents are picked',
  operator_hold_by_buy: 'Operator rounds by buy',
  operator_setup_cell: 'Where the Operator stands on defence',
  operator_forward_share: 'How far forward the Operator plays',
  operator_holder_forward_share: 'How far forward the holder plays',
  operator_possession_shift: 'The Operator changing hands',
  utility_next_spot: 'Next utility spot',
  sentinel_utility_next_spot: 'Next utility spot, sentinels',
  map_record_vs_overall: 'Map record against overall record',
  self_scout_utility: 'Own utility, read by an opponent',
  stacked_placeables: 'Stacked placed utility on defence',
  smoke_by_window: 'First smoke by 10, 20, 30 and 45 seconds',
  wall_flash_combo: 'Flash and wall together',
  flash_combos: 'Flash with a wall or a smoke',
  flash_chain: 'Two flashes in a row',
}

export const kindWords = (kind: string) => KIND_WORDS[kind] ?? kind.replaceAll('_', ' ')

export const statusOf = (row: AccuracyRow | undefined): HoldsStatus =>
  row?.result ?? 'too_few_games'

const held = (s: Share) => `${percentOf(s)} in 100`

// "held 68 in 100 on unseen maps (9391 of 13881), guessing: 53"
export const accuracyWords = (row: AccuracyRow, unit = 'maps') =>
  row.ours && row.guess
    ? `held ${held(row.ours)} on unseen ${unit} (${row.ours.count} of ${row.ours.total}), guessing: ${percentOf(row.guess)}`
    : ''

// Plain-words names of the served numbers that are a record, never a forecast.
export const HISTORY_WORDS: Record<string, string> = {
  overview_record: 'Record, maps and sides',
  overview_economy: 'Rounds by buy',
  match_history: 'Match history',
  replay: 'Veto replay',
  maps_utility: 'Utility on the map',
  players_agents: 'Agents by player',
  operator_counts: 'Operator counts',
  spots_seen: 'Spots seen',
  overview_duels: 'First kills with and without a flash',
}

export const historyWords = (kind: string) => HISTORY_WORDS[kind] ?? kind.replaceAll('_', ' ')
