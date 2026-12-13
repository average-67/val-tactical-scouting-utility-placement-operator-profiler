import { useNavigate, useSearch } from '@tanstack/react-router'
import { ChevronLeft, ChevronRight, ChevronsUpDown, Search, X } from 'lucide-react'
import { createContext, type ReactNode, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { cn } from '@/lib/utils'
import { Select } from './filter-panel'
import { TeamTag } from './team-tag'

/** One team to choose: `tag` its short name, `sub` its sample (games or maps, record), `tags` plain text facts (league, latest event); `off` is the reason it cannot be chosen now (shown, never hidden). */
export type TeamOption = { slug: string; name: string; tag: string; sub: string; group: string; tags?: string[]; off?: string }

// one screen of cards: 3 x 3 from 480 px, 4 in one column on a phone, so the window never scrolls
const pageSize = () => (matchMedia('(min-width: 480px)').matches ? 9 : 4)

/** Search, league chips and one page of team cards, the current team first; pages instead of a scrolling list. */
export function TeamGrid({ teams, current, onPick, autoFocus }: { teams: TeamOption[]; current?: string; onPick: (slug: string) => void; autoFocus?: boolean }) {
  const [q, setQ] = useState('')
  const [group, setGroup] = useState('All')
  const [page, setPage] = useState(0)
  const PAGE = pageSize()
  const groups = useMemo(() => ['All', ...new Set(teams.map((t) => t.group))], [teams])
  const ordered = useMemo(() => [...teams.filter((t) => t.slug === current), ...teams.filter((t) => t.slug !== current && !t.off), ...teams.filter((t) => t.slug !== current && t.off)], [teams, current])
  const needle = q.trim().toLowerCase()
  const matches = ordered.filter((t) => (group === 'All' || t.group === group) && `${t.name} ${t.tag} ${t.sub} ${t.tags?.join(' ') ?? ''}`.toLowerCase().includes(needle))
  const pages = Math.max(1, Math.ceil(matches.length / PAGE))
  const at = Math.min(page, pages - 1)
  const shown = matches.slice(at * PAGE, (at + 1) * PAGE)
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex min-w-0 flex-1 basis-60 items-center gap-2 rounded-md border border-input bg-background px-3 py-1.5 focus-within:outline-2 focus-within:outline-ring">
          <Search aria-hidden className="size-4 shrink-0 text-faint" />
          <input autoFocus={autoFocus} value={q} onChange={(e) => (setQ(e.target.value), setPage(0))} placeholder="Search teams" aria-label="Search teams" className="w-full min-w-0 bg-transparent outline-none" />
        </label>
        {groups.length > 2 && (
          <div className="flex shrink-0 items-center gap-2 text-label text-muted-foreground max-sm:w-full">
            League
            <Select label="League" value={group === 'All' ? '' : group} any="All leagues" options={groups.filter((g) => g !== 'All').map((g) => ({ value: g, label: g }))} onChange={(v) => (setGroup(v || 'All'), setPage(0))} />
          </div>
        )}
      </div>
      <div className="mt-4 grid grid-cols-1 gap-2 min-[480px]:grid-cols-2 md:grid-cols-3">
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
              className={cn('lift flex min-w-0 flex-col gap-1.5 rounded-lg border p-3 text-left', on ? 'border-brand bg-card ring-1 ring-brand' : 'border-border bg-card', t.off && 'cursor-not-allowed opacity-45')}
            >
              <span className="flex min-w-0 items-center gap-2">
                <TeamTag tag={t.tag} current={on} />
                <span className="min-w-0 font-medium leading-snug break-words">{t.name}</span>
                {on && <span className="ml-auto shrink-0 text-caption text-brand-2">Scouting now</span>}
              </span>
              <span className="text-label text-muted-foreground">{t.sub}</span>
              {t.off && <span className="text-caption text-faint">{t.off}</span>}
              {!t.off && t.tags?.map((x) => (
                <span key={x} className="text-label text-faint">
                  {x}
                </span>
              ))}
            </button>
          )
        })}
      </div>
      {shown.length === 0 && teams.length > 0 && <p className="mt-3 text-muted-foreground">No team matches “{q}”.</p>}
      {pages > 1 && (
        <nav aria-label="Team pages" className="mt-3 flex items-center justify-end gap-2 text-label text-muted-foreground">
          <span aria-live="polite">
            {at * PAGE + 1}–{at * PAGE + shown.length} of {matches.length} teams
          </span>
          <button type="button" aria-label="Previous teams" disabled={at === 0} onClick={() => setPage(at - 1)} className="grid size-8 place-items-center rounded-md border border-border hover:bg-accent disabled:opacity-40">
            <ChevronLeft aria-hidden className="size-4" />
          </button>
          <button type="button" aria-label="Next teams" disabled={at === pages - 1} onClick={() => setPage(at + 1)} className="grid size-8 place-items-center rounded-md border border-border hover:bg-accent disabled:opacity-40">
            <ChevronRight aria-hidden className="size-4" />
          </button>
        </nav>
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
    if (open && d && !d.open) {
      d.showModal()
      // the search box, not Close, takes focus: a coach opens the window to find a team
      d.querySelector('input')?.focus()
    }
    if (!open && d?.open) d.close()
    if (!open) return
    // the page behind the window stays put while it is open
    const root = document.documentElement
    const was = root.style.overflow
    root.style.overflow = 'hidden'
    return () => {
      root.style.overflow = was
    }
  }, [open])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className="mx-auto mt-[8svh] mb-auto max-h-[calc(92svh-1rem)] w-[min(960px,94vw)] lg:left-[248px] lg:w-[min(960px,calc(100vw-248px-3rem))] overscroll-contain rounded-xl border border-border bg-popover p-0 text-foreground shadow-3 backdrop:bg-black/50"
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
      <div className="p-5">{open && <TeamGrid teams={teams} current={current} onPick={onPick} autoFocus />}</div>
    </dialog>
  )
}

/** What the dialog is asked: its words, the team marked as current, teams to leave out, a reason to grey a team, and what a pick does. */
export type TeamAsk = { title: string; hint?: string; current?: string; exclude?: string; off?: (slug: string) => string | undefined; onPick: (slug: string) => void }
const Teams = createContext<{ teams: TeamOption[]; ask: (a: TeamAsk) => void }>({ teams: [], ask: () => {} })

/** Every team but `scouted`, the scouted team's league first: the likeliest opponents. One order for the dialog and the inline grid. */
function leagueFirst(teams: TeamOption[], scouted?: string) {
  const group = teams.find((t) => t.slug === scouted)?.group
  return teams.filter((t) => t.slug !== scouted).sort((a, b) => Number(b.group === group) - Number(a.group === group))
}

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
  const shown = asked ? leagueFirst(teams, asked.exclude).map((t) => ({ ...t, off: asked.off?.(t.slug) })) : []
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

/** One team of a pair, chosen in the team dialog: a labelled button; `reason` is the visible text of why it cannot change now. */
export function TeamField({ label, value, onPick, exclude, disabled, reason }: { label: string; value: string; onPick: (slug: string) => void; exclude?: string; disabled?: boolean; reason?: string }) {
  const { teams, ask } = useTeamDialog()
  const now = teams.find((t) => t.slug === value)
  const id = useId()
  return (
    <div className="flex items-center gap-2 text-label text-muted-foreground">
      <span id={`${id}-l`}>{label}</span>
      <button
        id={`${id}-b`}
        type="button"
        aria-disabled={disabled}
        aria-describedby={disabled ? reason : undefined}
        aria-labelledby={`${id}-l ${id}-b`}
        onClick={() => !disabled && ask({ title: `Choose ${label.toLowerCase()}`, current: value, exclude, onPick })}
        className={cn('flex items-center gap-2 rounded-md border border-input bg-background px-2 py-1 text-foreground focus-visible:outline-2 focus-visible:outline-ring', disabled && 'cursor-not-allowed opacity-60')}
      >
        {/* tag and name stay in the accessible name, so it holds the visible text */}
        {value ? (
          <>
            <TeamTag tag={now?.tag ?? value} />
            <span>{now?.name ?? value}</span>
          </>
        ) : (
          <span className="text-muted-foreground">Pick a team</span>
        )}
        <ChevronsUpDown aria-hidden className="size-3.5 text-faint" />
      </button>
    </div>
  )
}

/** A reason a team cannot be the opponent now (no games in the window), or undefined: greys it in the dialog and the grid, with the reason shown. */
export type OffReason = (slug: string) => string | undefined

/** The question both apps ask on Match report and Head to head. */
export const YOURS = 'Which team are you?'
/** Stored instead of a slug when the coach's own team is not in the data. */
export const NOT_IN_DATA = 'none'
const MINE = 'my-team'
const listeners = new Set<() => void>()
const readMine = () => {
  try {
    return localStorage.getItem(MINE) || undefined
  } catch {
    return undefined
  }
}

/** Remembers the coach's own team on this device (a slug, or NOT_IN_DATA; '' forgets it); every reader updates at once. */
export function rememberMyTeam(slug: string) {
  try {
    if (slug) localStorage.setItem(MINE, slug)
    else localStorage.removeItem(MINE)
  } catch {
    // storage off: the URL still carries the choice
  }
  listeners.forEach((l) => l())
}

/** The coach's own team as remembered on this device, or undefined. */
export function useMyTeam() {
  return useSyncExternalStore((cb) => (listeners.add(cb), () => listeners.delete(cb)), readMine, () => undefined)
}

/**
 * The head of Match report and Head to head: "<scouted> vs <yours>". `missing`: the coach said their team is not in the data, so the page shows the
 * scouted team alone, without the parts aimed at them.
 */
export function useVersus() {
  const search = useSearch({ from: '__root__' })
  const { teams } = useTeamDialog()
  const mine = useMyTeam()
  const name = (slug: string) => teams.find((t) => t.slug === slug)?.name ?? slug
  const missing = !search.opponent && mine === NOT_IN_DATA
  return { missing, title: search.opponent ? `${name(search.team)} vs ${name(search.opponent)}` : missing ? `${name(search.team)} vs your team` : undefined }
}

/** Shown when the coach's team is not in the data: the page works without it, and a team can still be picked. */
export function NotInData({ what }: { what: string }) {
  const search = useSearch({ from: '__root__' })
  const navigate = useNavigate()
  const { ask } = useTeamDialog()
  return (
    <p role="status" className="no-print mt-4 text-muted-foreground">
      Your team is not in the data, so {what}{' '}
      <button
        type="button"
        onClick={() => ask({ title: YOURS, exclude: search.team, onPick: (opponent) => (rememberMyTeam(opponent), navigate({ to: '.', search: { ...search, opponent } })) })}
        className="font-medium text-accent-text underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
      >
        Pick your team
      </button>
    </p>
  )
}

/** The "against" team of pages that compare two teams, in the URL as `opponent`: a button that opens the team dialog. */
export function OpponentField({ label = 'Your team', title = YOURS, required, off }: { label?: string; title?: string; required?: boolean; off?: OffReason }) {
  const search = useSearch({ from: '__root__' })
  const navigate = useNavigate()
  const { teams, ask } = useTeamDialog()
  const now = teams.find((t) => t.slug === search.opponent)
  const set = (opponent?: string) => {
    // a clear forgets the team too, or the page would fill it straight back in
    rememberMyTeam(opponent ?? '')
    navigate({ to: '.', search: { ...search, opponent } })
  }
  return (
    <div className="flex items-center gap-2 text-label text-muted-foreground">
      <span>{label}</span>
      <button
        type="button"
        onClick={() => ask({ title, current: search.opponent, exclude: search.team, off, onPick: set })}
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

/** A page that needs an opponent and has none: what it is, the teams as a wide grid to pick from (greyed with `off`), and the same choice in the team dialog. */
export function NeedOpponent({ what, title = YOURS, off, missing }: { what: string; title?: string; off?: OffReason; missing?: string }) {
  const search = useSearch({ from: '__root__' })
  const navigate = useNavigate()
  const { teams, ask } = useTeamDialog()
  const mine = useMyTeam()
  const remembered = teams.find((t) => t.slug === mine && t.slug !== search.team && !off?.(t.slug))
  // the team remembered on this device fills in by itself; the header's Change still picks another
  useEffect(() => {
    if (remembered) navigate({ to: '.', search: { ...search, opponent: remembered.slug }, replace: true })
  }, [remembered?.slug]) // eslint-disable-line react-hooks/exhaustive-deps
  const set = (opponent: string) => {
    rememberMyTeam(opponent)
    navigate({ to: '.', search: { ...search, opponent } })
    // this panel disappears with the pick; keep keyboard focus on the page instead of dropping it
    const main = document.querySelector<HTMLElement>('main')
    if (main) {
      main.tabIndex = -1
      main.focus({ preventScroll: true })
    }
  }
  const shown = leagueFirst(teams, search.team).map((t) => ({ ...t, off: off?.(t.slug) }))
  return (
    <section aria-label="Pick your team" className="mt-8 rounded-lg border border-border bg-card p-5 shadow-1">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-[65ch]">
          <h2 className="text-section font-semibold">Pick your team</h2>
          <p className="mt-1 text-muted-foreground">{what}</p>
        </div>
        <button
          type="button"
          onClick={() => ask({ title, current: search.opponent, exclude: search.team, off, onPick: set })}
          className="rounded-md bg-primary px-4 py-2 font-medium text-primary-foreground hover:opacity-90 focus-visible:outline-2 focus-visible:outline-ring"
        >
          {title}
        </button>
      </div>
      <div className="mt-5">
        <TeamGrid teams={shown} onPick={set} />
      </div>
      {missing && (
        <p className="mt-4 text-muted-foreground">
          {missing}{' '}
          <button type="button" onClick={() => rememberMyTeam(NOT_IN_DATA)} className="font-medium text-accent-text underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-ring">
            My team is not in the data
          </button>
        </p>
      )}
    </section>
  )
}
