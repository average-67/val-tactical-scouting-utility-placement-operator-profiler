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
}

export const kindWords = (kind: string) => KIND_WORDS[kind] ?? kind.replaceAll('_', ' ')

export const statusOf = (row: AccuracyRow | undefined, minTotal = 1): HoldsStatus =>
  !row || row.ours.total < minTotal ? 'too_few_games' : row.better ? 'holds_up' : 'record_only'

const held = (s: Share) => `${percentOf(s)} in 100`

// "held 68 in 100 on unseen maps (9391 of 13881), guessing: 53"
export const accuracyWords = (row: AccuracyRow, unit = 'maps') =>
  `held ${held(row.ours)} on unseen ${unit} (${row.ours.count} of ${row.ours.total}), guessing: ${percentOf(row.guess)}`
