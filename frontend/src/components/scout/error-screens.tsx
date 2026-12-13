import { useQueryClient } from '@tanstack/react-query'
import type { ErrorComponentProps } from '@tanstack/react-router'
import { Link, useLocation, useNavigate, useSearch } from '@tanstack/react-router'
import { type ReactNode, useState, useSyncExternalStore } from 'react'
import { useTeamDialog } from './team-picker'

/** Shared by both apps: 404, route error, "data server not answering", and the words for every API error code. */

const button = 'rounded-md border border-border bg-card px-3 py-1.5 text-label font-medium hover:border-brand focus-visible:outline-2 focus-visible:outline-ring'
const primary = 'rounded-md bg-primary px-3 py-1.5 text-label font-medium text-primary-foreground hover:opacity-90 focus-visible:outline-2 focus-visible:outline-ring'

type Fix = 'wider' | 'reset' | 'retry' | 'start' | 'none'

/** Every code in both contracts: what happened, what to do next, and the button that does it. */
const CODES: Record<string, { text: string; fix: Fix }> = {
  no_games_in_window: { text: 'No games for this filter. Try Season or All.', fix: 'wider' },
  below_privacy_floor: { text: 'Too few games to show for this filter. Try Season or All.', fix: 'wider' },
  window_not_found: { text: "This window doesn't exist for this team. Try Season or All.", fix: 'wider' },
  team_not_found: { text: "This team isn't in the data. Choose another team from the sidebar.", fix: 'start' },
  invalid_opponent: { text: 'No comparison: this team has no games in this window, or it is the same team. Pick another team or a wider window.', fix: 'wider' },
  champion_not_found: { text: "That one isn't in the data. Pick another from the list.", fix: 'none' },
  map_not_found: { text: "That map isn't in the data. Pick another map.", fix: 'reset' },
  map_required: { text: 'Pick a map first.', fix: 'none' },
  invalid_request: { text: "That filter combination isn't valid. Reset the filters.", fix: 'reset' },
  invalid_draft_action: { text: "That step isn't allowed here. Undo the last step or start the series again.", fix: 'none' },
  picked_earlier: { text: 'That champion was picked in an earlier game and is locked. Pick another.', fix: 'none' },
  banned_this_game: { text: 'That champion is already banned in this game. Pick another.', fix: 'none' },
  wrong_turn: { text: "It isn't that team's turn. Undo the last step.", fix: 'none' },
  wrong_teams: { text: "The two teams don't match the series so far. Start the series again.", fix: 'none' },
  same_team: { text: 'Choose two different teams.', fix: 'none' },
  too_many_actions: { text: 'This game already has all its picks and bans. Mark the winner to go on.', fix: 'none' },
  invalid_winner: { text: 'Mark the winner as blue or red.', fix: 'none' },
  series_over: { text: 'The series is over. Start a new one.', fix: 'none' },
  game_incomplete: { text: 'Finish all picks and bans before marking the winner.', fix: 'none' },
  not_found: { text: "We couldn't find that. Go back to Start.", fix: 'start' },
  method_not_allowed: { text: "The data server refused that request. Reload the page; if it keeps happening, copy the details and send them to us.", fix: 'retry' },
  rate_limited: { text: 'Too many requests at once. Wait a few seconds, then try again.', fix: 'retry' },
  unauthorized: { text: 'The data server refused access. Check that you opened the right address.', fix: 'none' },
}

/** The filters an error can name in its params, with the URL key that carries each. */
/** `key` lists the URL keys that can carry it: Operator and Utility call the opponent `against`. */
const CUTS: { param: string; key: string[]; label: string; team?: boolean }[] = [
  { param: 'opponent', key: ['opponent', 'against'], label: 'Opponent', team: true },
  { param: 'game_number', key: ['game'], label: 'Game in series' },
  { param: 'side', key: ['side'], label: 'Side' },
  { param: 'map', key: ['map'], label: 'Map' },
  { param: 'weapon', key: ['weapon'], label: 'Weapon' },
]
const REASONS: Record<string, string> = {
  same_team: 'It is the scouted team: pick a different one.',
  last_window: 'Last N games take no opponent: remove it, or pick a season, event or patch range.',
  no_games_in_window: 'It has no games in this window.',
  last_with_opponent: 'Last N games take no opponent: remove it, or pick a season, event or patch range.',
}
const cap = (v: string) => v.charAt(0).toUpperCase() + v.slice(1)

/** A short message for one API error code, with the button that fixes it. `params` names the filters that emptied the answer: each gets its own "Remove" button. */
export function ErrorNotice({ code, params }: { code?: string; params?: Record<string, string | number> }) {
  const known = code ? CODES[code] : undefined
  const { text, fix } = known ?? { text: 'Could not load this page. Try again.', fix: 'retry' as Fix }
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const search = useSearch({ from: '__root__' }) as Record<string, unknown>
  const { teams } = useTeamDialog()
  const teamName = (slug: string) => teams.find((t) => t.slug === slug)?.name ?? slug
  const go = (next: Record<string, unknown>) => navigate({ to: '.', search: next as never })
  // invalid_opponent names the opponent as `team`; a 404 names the filters it was cut by.
  const named = code === 'invalid_opponent' ? (params?.team !== undefined ? [{ ...CUTS[0], value: String(params.team) }] : []) : CUTS.filter((c) => params?.[c.param] !== undefined).map((c) => ({ ...c, value: String(params![c.param]) }))
  const cuts = named.flatMap((c) => {
    const key = c.key.find((k) => search[k] !== undefined)
    return key ? [{ ...c, key }] : []
  })
  // on Head to head and Match report the second team is the coach's own
  const versus = useLocation({ select: (l) => l.pathname === '/matchup' || l.pathname === '/report' })
  const shown = (c: (typeof cuts)[number]) => `${c.param === 'opponent' && versus ? 'Your team' : c.label}: ${c.team ? teamName(c.value) : cap(c.value)}`
  const reason = typeof params?.reason === 'string' ? REASONS[params.reason] : undefined
  const why = code === 'invalid_opponent' && reason ? `${cuts[0] ? teamName(cuts[0].value) : 'This team'}: ${reason}` : cuts.length > 0 && fix === 'wider' ? `No games for ${cuts.map(shown).join(', ')}.` : undefined
  const generic = !(code === 'invalid_opponent' && cuts.length > 0) && !(fix === 'wider' && cuts.length > 0)
  return (
    <div role="alert" className="mt-10 max-w-xl rounded-lg border border-border bg-card shadow-1 p-5">
      <p className="text-foreground">{why ?? text}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {cuts.map((c) => (
          <button key={c.key} type="button" className={primary} onClick={() => go({ ...search, [c.key]: undefined })}>
            Remove {shown(c)}
          </button>
        ))}
        {fix === 'wider' && generic && <button type="button" className={primary} onClick={() => go({ ...search, window: 'all' })}>Show all games</button>}
        {fix === 'reset' && <button type="button" className={primary} onClick={() => go({ team: search.team })}>Reset filters</button>}
        {fix === 'retry' && <button type="button" className={primary} onClick={() => queryClient.refetchQueries({ type: 'active' })}>Try again</button>}
        {fix !== 'retry' && <Link to="/" search={search as never} className={button}>Go to Start</Link>}
      </div>
    </div>
  )
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mx-auto mt-16 max-w-xl rounded-lg border border-border bg-card shadow-1 p-6">
      <h1 className="text-page leading-tight font-semibold tracking-[-0.02em]">{title}</h1>
      {children}
    </div>
  )
}

/** Router notFoundComponent: unknown address, with links to the start page and the headline tools. */
export function NotFound({ tools }: { tools: readonly { to: string; label: string }[] }) {
  const search = useSearch({ from: '__root__' })
  return (
    <Panel title="Page not found">
      <p className="mt-2 text-muted-foreground">There is no page at this address. Go to Start or open one of the tools.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link to="/" search={search as never} className={primary}>Start</Link>
        {tools.map((t) => (
          <Link key={t.to} to={t.to} search={search as never} className={button}>{t.label}</Link>
        ))}
      </div>
    </Panel>
  )
}

/** Router errorComponent: a render error on one page. */
export function RouteError({ error, reset }: ErrorComponentProps) {
  const search = useSearch({ from: '__root__' })
  const [copied, setCopied] = useState(false)
  const details = `${error instanceof Error ? `${error.name}: ${error.message}\n${error.stack ?? ''}` : String(error)}\n${location.pathname}${location.search}`
  return (
    <Panel title="Something went wrong on this page">
      <p className="mt-2 text-muted-foreground">The rest of the app still works. Try again, or go back to Start.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className={primary} onClick={reset}>Try again</button>
        <button type="button" className={button} onClick={() => navigator.clipboard.writeText(details).then(() => setCopied(true))}>{copied ? 'Copied' : 'Copy details'}</button>
        <Link to="/" search={search as never} className={button}>Go to Start</Link>
      </div>
    </Panel>
  )
}

// A fetch that throws means the data server did not answer (HTTP errors come back as answers with a status).
let down = false
const listeners = new Set<() => void>()
export function setApiDown(value: boolean) {
  if (down === value) return
  down = value
  listeners.forEach((l) => l())
}

/** Shown above the page while the data server is not answering. */
export function ApiDownBanner() {
  const isDown = useSyncExternalStore((cb) => (listeners.add(cb), () => void listeners.delete(cb)), () => down)
  const queryClient = useQueryClient()
  if (!isDown) return null
  return (
    <div role="alert" className="mt-6 rounded-lg border border-border bg-card shadow-1 p-5">
      <h2 className="text-section font-semibold">API not reachable</h2>
      <p className="mt-1 text-muted-foreground">The data server isn't answering. In local development, check that the API is running on localhost, then try again.</p>
      <button type="button" className={`${primary} mt-3`} onClick={() => queryClient.refetchQueries({ type: 'active' })}>Try again</button>
    </div>
  )
}
