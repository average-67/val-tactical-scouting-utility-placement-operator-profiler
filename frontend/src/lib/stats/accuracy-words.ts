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
}

export const historyWords = (kind: string) => HISTORY_WORDS[kind] ?? kind.replaceAll('_', ' ')
