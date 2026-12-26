import type { HoldsStatus } from '@/lib/stats/shapes'

export const STATUS_WORDS: Record<HoldsStatus, string> = {
  holds_up: 'Tested',
  record_only: 'History only',
  too_few_games: 'Too few games',
}

export const WHY: Record<HoldsStatus, string> = {
  holds_up: 'It came back in later games more often than a plain guess.',
  record_only: 'What happened so far. In tests it did not tell what comes next.',
  too_few_games: 'Not enough games to test if it comes back.',
}
