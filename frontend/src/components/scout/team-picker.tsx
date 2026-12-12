import { Search, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

/** One team to choose: `sub` is its sample (games or maps, record), `tags` are plain text facts (league, latest event), `mark` its short name. */
export type TeamOption = { slug: string; name: string; sub: string; group: string; tags?: string[]; mark?: string }

/** Two letters for a team without a short name: the first letters of its first two words, else its first two letters. */
export const initials = (name: string) => {
  const words = name.split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w))
  return (words.length > 1 ? words[0][0] + words[1][0] : name.replace(/[^A-Za-z0-9]/g, '').slice(0, 2)).toUpperCase()
}

/** Search, league chips and one card per team; the current team first. `limit` shows that many until the coach asks for all. */
export function TeamGrid({ teams, current, onPick, limit, autoFocus }: { teams: TeamOption[]; current?: string; onPick: (slug: string) => void; limit?: number; autoFocus?: boolean }) {
  const [q, setQ] = useState('')
  const [group, setGroup] = useState('All')
  const [all, setAll] = useState(false)
  const groups = useMemo(() => ['All', ...new Set(teams.map((t) => t.group))], [teams])
  const ordered = useMemo(() => [...teams.filter((t) => t.slug === current), ...teams.filter((t) => t.slug !== current)], [teams, current])
  const needle = q.trim().toLowerCase()
  const matches = ordered.filter((t) => (group === 'All' || t.group === group) && `${t.name} ${t.mark ?? ''} ${t.sub} ${t.tags?.join(' ') ?? ''}`.toLowerCase().includes(needle))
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
              className={cn('shrink-0 rounded-md border px-2.5 py-1 text-label whitespace-nowrap', g === group ? 'border-brand bg-accent-tint text-foreground' : 'border-border text-muted-foreground hover:text-foreground')}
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
              onClick={() => onPick(t.slug)}
              className={cn('lift flex min-w-0 items-start gap-3 rounded-lg border p-3 text-left', on ? 'border-brand bg-card ring-1 ring-brand' : 'border-border bg-card')}
            >
              <span aria-hidden className={cn('grid size-9 shrink-0 place-items-center rounded-md border text-label font-semibold max-sm:hidden', on ? 'border-brand text-brand' : 'border-border text-muted-foreground')}>
                {(t.mark ?? initials(t.name)).slice(0, 3)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{t.name}</span>
                <span className="block truncate text-label text-muted-foreground">{t.sub}</span>
                {t.tags && t.tags.length > 0 && <span className="block truncate text-label text-faint">{t.tags.join(', ')}</span>}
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
export function TeamPicker({ open, title, teams, current, onPick, onClose }: {
  open: boolean
  title: string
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
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className="m-auto w-[min(960px,94vw)] rounded-xl border border-border bg-popover p-0 text-foreground shadow-3 backdrop:bg-black/50"
    >
      <div className="flex items-center justify-between border-b border-border px-5 py-4">
        <h2 className="text-section font-semibold">{title}</h2>
        <button type="button" aria-label="Close" className="grid size-8 place-items-center rounded-md hover:bg-accent" onClick={onClose}>
          <X className="size-4" />
        </button>
      </div>
      <div className="max-h-[70vh] overflow-y-auto p-5">{open && <TeamGrid teams={teams} current={current} onPick={onPick} autoFocus />}</div>
    </dialog>
  )
}
