import { useNavigate } from '@tanstack/react-router'
import { ChevronsUpDown, X } from 'lucide-react'
import { useEffect, useId, useRef } from 'react'
import type { OffReason } from '@/lib/page-scope'
import { NOT_IN_DATA, rememberMyTeam, useMyTeam, YOURS } from '@/lib/my-team'
import { useTeamAsk } from '@/lib/team-dialog'
import { cn } from '@/lib/utils'
import { type TeamOption } from './team-grid'
import { TeamGrid } from './team-grid'
import { TeamTag } from './team-tag'
import { usePageSearch, useRouteTeam, useTeamList } from './use-teams'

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
      className="mx-auto mt-[8svh] mb-auto max-h-[calc(92svh-1rem)] w-[min(960px,94vw)] lg:left-[252px] lg:w-[min(960px,calc(100vw-252px-3rem))] overscroll-contain rounded-xl border border-border bg-popover p-0 text-foreground shadow-3 backdrop:bg-black/50"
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

function leagueFirst(teams: TeamOption[], scouted?: string) {
  const group = teams.find((t) => t.slug === scouted)?.group
  return teams.filter((t) => t.slug !== scouted).sort((a, b) => Number(b.group === group) - Number(a.group === group))
}

export const useTeamDialog = () => ({ teams: useTeamList().options, ask: useTeamAsk((s) => s.ask) })

export function TeamDialog() {
  const teams = useTeamList().options
  const { asked, open, close } = useTeamAsk()
  const shown = asked ? leagueFirst(teams, asked.exclude).map((t) => ({ ...t, off: asked.off?.(t.slug) })) : []
  return (
    <TeamPicker
      open={open}
      title={asked?.title ?? ''}
      hint={asked?.hint}
      teams={shown}
      current={asked?.current}
      onClose={close}
      onPick={(slug) => {
        close()
        asked?.onPick(slug)
      }}
    />
  )
}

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

export type { OffReason } from '@/lib/page-scope'
export type { TeamOption } from './team-grid'
export { TeamGrid } from './team-grid'
export { NeedOpponent } from './need-opponent'

export { NOT_IN_DATA, rememberMyTeam, useMyTeam, YOURS } from '@/lib/my-team'
/**
 * The head of Match report and Head to head: "<scouted> vs <yours>". `missing`: the coach said their team is not in the data, so the page shows the
 * scouted team alone, without the parts aimed at them.
 */
export function useVersus() {
  const team = useRouteTeam() ?? ''
  const search = usePageSearch()
  const { teams } = useTeamDialog()
  const mine = useMyTeam()
  const name = (slug: string) => teams.find((t) => t.slug === slug)?.name ?? slug
  const missing = !search.vs && mine === NOT_IN_DATA
  return { missing, title: search.vs ? `${name(team)} vs ${name(search.vs)}` : missing ? `${name(team)} vs your team` : undefined }
}

export function NotInData({ what }: { what: string }) {
  const team = useRouteTeam() ?? ''
  const search = usePageSearch()
  const navigate = useNavigate()
  const { ask } = useTeamDialog()
  return (
    <p role="status" className="no-print mt-4 text-muted-foreground">
      Your team is not in the data, so {what}{' '}
      <button
        type="button"
        onClick={() => ask({ title: YOURS, exclude: team, onPick: (vs) => (rememberMyTeam(vs), navigate({ to: '.', search: { ...search, vs } })) })}
        className="font-medium text-accent-text underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
      >
        Pick your team
      </button>
    </p>
  )
}

export function OpponentField({ label = 'Your team', title = YOURS, required, off }: { label?: string; title?: string; required?: boolean; off?: OffReason }) {
  const team = useRouteTeam() ?? ''
  const search = usePageSearch()
  const navigate = useNavigate()
  const { teams, ask } = useTeamDialog()
  const now = teams.find((t) => t.slug === search.vs)
  const set = (vs?: string) => {
    // a clear forgets the team too, or the page would fill it straight back in
    rememberMyTeam(vs ?? '')
    navigate({ to: '.', search: { ...search, vs } })
  }
  return (
    <div className="flex items-center gap-2 text-label text-muted-foreground">
      <span>{label}</span>
      <button
        type="button"
        onClick={() => ask({ title, current: search.vs, exclude: team, off, onPick: set })}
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
