export const API_DOWN_TITLE = 'API not reachable'
export const API_DOWN_TEXT = "We couldn't reach the data. Wait a moment, then press Try again."

export const ErrorFix = {
  wider: 'wider',
  reset: 'reset',
  retry: 'retry',
  start: 'start',
  none: 'none',
} as const
export type ErrorFix = (typeof ErrorFix)[keyof typeof ErrorFix]

export const CODES: Record<string, { text: string; fix: ErrorFix }> = {
  no_games_in_window: { text: 'No games for this filter. Try Season or All.', fix: ErrorFix.wider },
  no_round_detail: {
    text: 'No round detail in this window: these games come from result-only data. Pick an earlier window.',
    fix: ErrorFix.wider,
  },
  not_recorded: {
    text: "The data didn't record this team's map vetoes in this window. Only some events have them.",
    fix: ErrorFix.wider,
  },
  window_not_found: {
    text: "This window doesn't exist for this team. Try Season or All.",
    fix: ErrorFix.wider,
  },
  team_not_found: {
    text: "This team isn't in the data. Go to Start and choose another team.",
    fix: ErrorFix.start,
  },
  opponent_not_found: {
    text: "That opponent isn't in the data. Pick another team.",
    fix: ErrorFix.none,
  },
  invalid_opponent: {
    text: 'No comparison: this team has no games in this window, or it is the same team. Pick another team or a wider window.',
    fix: ErrorFix.wider,
  },
  same_team: { text: 'Choose two different teams.', fix: ErrorFix.none },
  map_not_found: { text: "That map isn't in the data. Pick another map.", fix: ErrorFix.reset },
  map_required: { text: 'Pick a map first.', fix: ErrorFix.none },
  invalid_request: {
    text: "That filter combination isn't valid. Reset the filters.",
    fix: ErrorFix.reset,
  },
  not_found: { text: "We couldn't find that. Go back to Start.", fix: ErrorFix.start },
  method_not_allowed: {
    text: 'The data server refused that request. Reload the page; if it keeps happening, copy the details and send them to us.',
    fix: ErrorFix.retry,
  },
  rate_limited: {
    text: 'Too many requests at once. Wait a few seconds, then try again.',
    fix: ErrorFix.retry,
  },
  unauthorized: {
    text: 'The data server refused access. Check that you opened the right address.',
    fix: ErrorFix.none,
  },
}

export const CUTS: { param: string; key: string[]; label: string; team?: boolean }[] = [
  { param: 'opponent', key: ['vs', 'against'], label: 'Opponent', team: true },
  { param: 'side', key: ['side'], label: 'Side' },
  { param: 'map', key: ['map'], label: 'Map' },
  { param: 'weapon', key: ['weapon'], label: 'Weapon' },
  { param: 'agent', key: ['agent'], label: 'Agent' },
  { param: 'player', key: ['player'], label: 'Player' },
]
export const REASONS: Record<string, string> = {
  same_team: 'It is the scouted team: pick a different one.',
  no_games_in_window: 'It has no games in this window.',
}
