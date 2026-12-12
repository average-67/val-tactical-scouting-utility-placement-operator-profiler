import { useNavigate, useSearch } from '@tanstack/react-router'
import { ChevronsUpDown, Search, X } from 'lucide-react'
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { TeamTag } from './team-tag'

/** One team to choose: `tag` its short name, `sub` its sample (games or maps, record), `tags` plain text facts (league, latest event); `off` is the reason it cannot be chosen now (shown, never hidden). */
export type TeamOption = { slug: string; name: string; tag: string; sub: string; group: string; tags?: string[]; off?: string }

/** Search, league chips and one card per team; the current team first. `limit` shows that many until the coach asks for all. */
export function TeamGrid({ teams, current, onPick, limit, autoFocus }: { teams: TeamOption[]; current?: string; onPick: (slug: string) => void; limit?: number; autoFocus?: boolean }) {
  const [q, setQ] = useState('')
  const [group, setGroup] = useState('All')
  const [all, setAll] = useState(false)
  const groups = useMemo(() => ['All', ...new Set(teams.map((t) => t.group))], [teams])
  const ordered = useMemo(() => [...teams.filter((t) => t.slug === current), ...teams.filter((t) => t.slug !== current && !t.off), ...teams.filter((t) => t.slug !== current && t.off)], [teams, current])
  const needle = q.trim().toLowerCase()
  const matches = ordered.filter((t) => (group === 'All' || t.group === group) && `${t.name} ${t.tag} ${t.sub} ${t.tags?.join(' ') ?? ''}`.toLowerCase().includes(needle))
  const cut = limit !== undefined && !all && !needle && group === 'All'
  const shown = cut ? matches.slice(0, limit) : matches
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex min-w-0 flex-1 basis-60 items-center gap-2 rounded-md border border-input bg-background px-3 py-1.5">
          <Search aria-hidden className="size-4 shrink-0 text-faint" />
          <input autoFocus={autoFocus} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search teams" aria-label="Search teams" className="w-full min-w-0 bg-transparent outline-none" />
        </label>
        <div role="group" aria-label="League" className="flex gap-1 max-sm:-mx-1 max-sm:w-full max-sm:overflow-x-auto max-sm:px-1 max-sm:pb-1 sm:flex-wrap">
          {groups.map((g) => (
            <button
              key={g}
              type="button"
              aria-pressed={g === group}
              onClick={() => setGroup(g)}
              className={`shrink-0 rounded-md border px-2.5 py-1 text-label whitespace-nowrap ${g === group ? 'border-brand bg-accent-tint text-foreground' : 'border-border text-muted-foreground hover:text-foreground'}`}
            >
              {g}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(min(100%,9.5rem),1fr))] sm:grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] gap-2">
        {shown.map((t) => {
          const on = t.slug === current
          return (
            <button
              key={t.slug}
              type="button"
              aria-pressed={on}
              aria-disabled={!!t.off}
              title={t.off}
              onClick={() => !t.off && onPick(t.slug)}
              className={cn('lift flex min-w-0 items-start gap-3 rounded-lg border p-3 text-left', on ? 'border-brand bg-card ring-1 ring-brand' : 'border-border bg-card', t.off && 'cursor-not-allowed opacity-45')}
            >
              <TeamTag tag={t.tag} current={on} className="mt-0.5 max-sm:hidden" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{t.name}</span>
                <span className="block truncate text-label text-muted-foreground">{t.sub}</span>
                {t.off && <span className="block text-caption text-faint">{t.off}</span>}
                {!t.off && t.tags && t.tags.length > 0 && <span className="block truncate text-label text-faint">{t.tags.join(', ')}</span>}
              </span>
            </button>
          )
        })}
      </div>
      {shown.length === 0 && <p className="mt-3 text-muted-foreground">No team matches “{q}”.</p>}
      {cut && matches.length > shown.length && (
        <button type="button" onClick={() => setAll(true)} className="mt-3 text-label text-brand-2 underline-offset-2 hover:underline">
          Show all {matches.length} teams
        </button>
      )}
    </div>
  )
}

/** Modal team chooser: the same grid in a dialog. */
export function TeamPicker({ open, title, hint, teams, current, onPick, onClose }: {
  open: boolean
  title: string
  hint?: string
  teams: TeamOption[]
  current?: string
  onPick: (slug: string) => void
  onClose: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (open && d && !d.open) d.showModal()
    if (!open && d?.open) d.close()
  }, [open])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className="m-auto w-[min(960px,94vw)] rounded-xl border border-border bg-popover p-0 text-foreground shadow-3 backdrop:bg-black/50"
    >
      <div className="flex items-center justify-between gap-4 border-b border-border px-5 py-4">
        <div className="min-w-0">
          <h2 className="text-section font-semibold">{title}</h2>
          {hint && <p className="text-label text-muted-foreground">{hint}</p>}
        </div>
        <button type="button" aria-label="Close" className="grid size-8 place-items-center rounded-md hover:bg-accent" onClick={onClose}>
          <X className="size-4" />
        </button>
      </div>
      <div className="max-h-[70vh] overflow-y-auto p-5">{open && <TeamGrid teams={teams} current={current} onPick={onPick} autoFocus />}</div>
    </dialog>
  )
}

/** What the dialog is asked: its words, the team marked as current, teams to leave out, a reason to grey a team, and what a pick does. */
export type TeamAsk = { title: string; hint?: string; current?: string; exclude?: string; off?: (slug: string) => string | undefined; onPick: (slug: string) => void }
const Teams = createContext<{ teams: TeamOption[]; ask: (a: TeamAsk) => void }>({ teams: [], ask: () => {} })

/** The one team dialog of the app: every place that chooses a team calls `ask` and the same window opens. */
export const useTeamDialog = () => useContext(Teams)

export function TeamDialogProvider({ teams, children }: { teams: TeamOption[]; children: ReactNode }) {
  const [asked, setAsked] = useState<TeamAsk>()
  const [open, setOpen] = useState(false)
  const ask = useCallback((a: TeamAsk) => {
    setAsked(a)
    setOpen(true)
  }, [])
  const value = useMemo(() => ({ teams, ask }), [teams, ask])
  const shown = asked ? teams.filter((t) => t.slug !== asked.exclude).map((t) => ({ ...t, off: asked.off?.(t.slug) })) : []
  return (
    <Teams.Provider value={value}>
      {children}
      <TeamPicker
        open={open}
        title={asked?.title ?? ''}
        hint={asked?.hint}
        teams={shown}
        current={asked?.current}
        onClose={() => setOpen(false)}
        onPick={(slug) => {
          setOpen(false)
          asked?.onPick(slug)
        }}
      />
    </Teams.Provider>
  )
}

/** The "against" team of pages that compare two teams, in the URL as `opponent`: a button that opens the team dialog. */
export function OpponentField({ label = 'Against', title = 'Who do you play next?', required }: { label?: string; title?: string; required?: boolean }) {
  const search = useSearch({ from: '__root__' })
  const navigate = useNavigate()
  const { teams, ask } = useTeamDialog()
  const now = teams.find((t) => t.slug === search.opponent)
  const set = (opponent?: string) => navigate({ to: '.', search: { ...search, opponent } })
  return (
    <div className="flex items-center gap-2 text-label text-muted-foreground">
      <span>{label}</span>
      <button
        type="button"
        onClick={() => ask({ title, current: search.opponent, exclude: search.team, onPick: set })}
        className="flex items-center gap-2 rounded-md border border-input bg-background px-2 py-1 text-foreground"
      >
        {now ? <TeamTag tag={now.tag} name={now.name} /> : <span className="text-muted-foreground">Pick a team</span>}
        <ChevronsUpDown aria-hidden className="size-3.5 text-faint" />
      </button>
      {now && !required && (
        <button type="button" aria-label={`Clear ${label.toLowerCase()}`} onClick={() => set(undefined)} className="grid size-6 place-items-center rounded-md hover:bg-accent">
          <X aria-hidden className="size-3.5" />
        </button>
      )}
    </div>
  )
}

/** A page that needs an opponent and has none: what it is, one button that opens the team dialog, and teams from the scouted team's league to start from. */
export function NeedOpponent({ what, title = 'Who do you play next?' }: { what: string; title?: string }) {
  const search = useSearch({ from: '__root__' })
  const navigate = useNavigate()
  const { teams, ask } = useTeamDialog()
  const set = (opponent: string) => {
    navigate({ to: '.', search: { ...search, opponent } })
    // this panel disappears with the pick; keep keyboard focus on the page instead of dropping it
    const main = document.querySelector<HTMLElement>('main')
    if (main) {
      main.tabIndex = -1
      main.focus({ preventScroll: true })
    }
  }
  const mine = teams.find((t) => t.slug === search.team)
  const near = teams.filter((t) => t.slug !== search.team && mine && t.group === mine.group).slice(0, 4)
  return (
    <section aria-label="Pick the opponent" className="mt-10 max-w-xl rounded-lg border border-border bg-card p-5 shadow-1">
      <h2 className="text-section font-semibold">No opponent picked yet</h2>
      <p className="mt-1 text-muted-foreground">{what}</p>
      <button
        type="button"
        onClick={() => ask({ title, current: search.opponent, exclude: search.team, onPick: set })}
        className="mt-4 rounded-md bg-primary px-4 py-2 font-medium text-primary-foreground hover:opacity-90 focus-visible:outline-2 focus-visible:outline-ring"
      >
        {title}
      </button>
      {near.length > 0 && (
        <div className="mt-4">
          <div className="text-label text-faint">Teams in {mine?.group}</div>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {near.map((t) => (
              <button key={t.slug} type="button" onClick={() => set(t.slug)} className="rounded-md border border-border px-2.5 py-1 text-label hover:border-input">
                {t.name}
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}
