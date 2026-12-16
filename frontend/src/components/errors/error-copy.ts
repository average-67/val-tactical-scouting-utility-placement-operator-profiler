export const API_DOWN_TITLE = 'API not reachable'
export const API_DOWN_TEXT = "We couldn't reach the data. Wait a moment, then press Try again."

export const button =
  'inline-flex min-h-11 items-center rounded-md border border-border bg-card px-3 py-1.5 text-label font-medium hover:border-brand focus-visible:outline-2 focus-visible:outline-ring'
export const primary =
  'inline-flex min-h-11 items-center rounded-md bg-primary px-3 py-1.5 text-label font-medium text-primary-foreground hover:opacity-90 focus-visible:outline-2 focus-visible:outline-ring'

export type Fix = 'wider' | 'reset' | 'retry' | 'start' | 'none'

export const CODES: Record<string, { text: string; fix: Fix }> = {
  no_games_in_window: { text: 'No games for this filter. Try Season or All.', fix: 'wider' },
  not_recorded: {
    text: "The data didn't record this team's map vetoes in this window. Only some events have them.",
    fix: 'wider',
  },
  below_privacy_floor: {
    text: 'Too few games to show for this filter. Try Season or All.',
    fix: 'wider',
  },
  window_not_found: {
    text: "This window doesn't exist for this team. Try Season or All.",
    fix: 'wider',
  },
  team_not_found: {
    text: "This team isn't in the data. Go to Start and choose another team.",
    fix: 'start',
  },
  invalid_opponent: {
    text: 'No comparison: this team has no games in this window, or it is the same team. Pick another team or a wider window.',
    fix: 'wider',
  },
  map_not_found: { text: "That map isn't in the data. Pick another map.", fix: 'reset' },
  map_required: { text: 'Pick a map first.', fix: 'none' },
  invalid_request: {
    text: "That filter combination isn't valid. Reset the filters.",
    fix: 'reset',
  },
  not_found: { text: "We couldn't find that. Go back to Start.", fix: 'start' },
  method_not_allowed: {
    text: 'The data server refused that request. Reload the page; if it keeps happening, copy the details and send them to us.',
    fix: 'retry',
  },
  rate_limited: {
    text: 'Too many requests at once. Wait a few seconds, then try again.',
    fix: 'retry',
  },
  unauthorized: {
    text: 'The data server refused access. Check that you opened the right address.',
    fix: 'none',
  },
}

export const CUTS: { param: string; key: string[]; label: string; team?: boolean }[] = [
  { param: 'opponent', key: ['vs', 'against'], label: 'Opponent', team: true },
  { param: 'side', key: ['side'], label: 'Side' },
  { param: 'map', key: ['map'], label: 'Map' },
  { param: 'weapon', key: ['weapon'], label: 'Weapon' },
]
export const REASONS: Record<string, string> = {
  last_window:
    "Last N maps can't take an opponent. Remove the opponent, or pick a season, event or patch range.",
  no_games_in_window: 'It has no games in this window.',
}
