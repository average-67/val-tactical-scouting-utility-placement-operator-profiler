import { ChevronLeft, ChevronRight, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { cn } from '@/lib/utils'
import { useMedia } from '@/hooks/use-media'
import { Select } from '@/components/filters/filter-panel'
import type { TeamOption } from '@/lib/teams/team-option'
import { TeamTag } from './team-tag'

export function TeamGrid({
  teams,
  current,
  onPick,
  autoFocus,
}: {
  teams: TeamOption[]
  current?: string
  onPick: (slug: string) => void
  autoFocus?: boolean
}) {
  const [q, setQ] = useState('')
  const [group, setGroup] = useState('All')
  const [page, setPage] = useState(0)
  const PAGE = useMedia('(min-width: 480px)') ? 9 : 4
  const groups = useMemo(() => ['All', ...new Set(teams.map((t) => t.group))], [teams])
  const ordered = useMemo(
    () => [
      ...teams.filter((t) => t.slug === current),
      ...teams.filter((t) => t.slug !== current && !t.off),
      ...teams.filter((t) => t.slug !== current && t.off),
    ],
    [teams, current],
  )
  const needle = q.trim().toLowerCase()
  const matches = ordered.filter(
    (t) =>
      (group === 'All' || t.group === group) &&
      `${t.name} ${t.tag} ${t.sub} ${t.tags?.join(' ') ?? ''}`.toLowerCase().includes(needle),
  )
  const pages = Math.max(1, Math.ceil(matches.length / PAGE))
  const at = Math.min(page, pages - 1)
  const shown = matches.slice(at * PAGE, (at + 1) * PAGE)
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex min-w-0 flex-1 basis-60 items-center gap-2 rounded-md border border-input bg-background px-3 py-1.5 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring">
          <Search aria-hidden className="size-4 shrink-0 text-faint" />
          <input
            autoFocus={autoFocus}
            value={q}
            onChange={(e) => (setQ(e.target.value), setPage(0))}
            placeholder="Search teams"
            aria-label="Search teams"
            className="w-full min-w-0 bg-transparent outline-none"
          />
        </label>
        {groups.length > 2 && (
          <div className="flex shrink-0 items-center gap-2 text-label text-muted-foreground max-sm:w-full">
            League
            <Select
              label="League"
              value={group === 'All' ? '' : group}
              any="All leagues"
              options={groups.filter((g) => g !== 'All').map((g) => ({ value: g, label: g }))}
              onChange={(v) => (setGroup(v || 'All'), setPage(0))}
            />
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
              className={cn(
                'lift flex min-w-0 flex-col gap-1.5 rounded-lg border p-3 text-left',
                on ? 'border-brand bg-card ring-1 ring-brand' : 'border-border bg-card',
                t.off && 'cursor-not-allowed opacity-45',
              )}
            >
              <span className="flex min-w-0 items-center gap-2">
                <TeamTag tag={t.tag} current={on} />
                <span className="min-w-0 font-medium leading-snug break-words">{t.name}</span>
                {on && (
                  <span className="ml-auto shrink-0 text-caption text-brand-2">Scouting now</span>
                )}
              </span>
              <span className="text-label text-muted-foreground">{t.sub}</span>
              {t.off && <span className="text-caption text-faint">{t.off}</span>}
              {!t.off &&
                t.tags?.map((x) => (
                  <span key={x} className="text-label text-faint">
                    {x}
                  </span>
                ))}
            </button>
          )
        })}
      </div>
      {shown.length === 0 && teams.length > 0 && (
        <p className="mt-3 text-muted-foreground">No team matches “{q}”.</p>
      )}
      {pages > 1 && (
        <nav
          aria-label="Team pages"
          className="mt-3 flex items-center justify-end gap-2 text-label text-muted-foreground"
        >
          <span aria-live="polite">
            {at * PAGE + 1}–{at * PAGE + shown.length} of {matches.length} teams
          </span>
          <button
            type="button"
            aria-label="Previous teams"
            disabled={at === 0}
            onClick={() => setPage(at - 1)}
            className="grid size-8 place-items-center rounded-md border border-border hover:bg-accent disabled:opacity-40"
          >
            <ChevronLeft aria-hidden className="size-4" />
          </button>
          <button
            type="button"
            aria-label="Next teams"
            disabled={at === pages - 1}
            onClick={() => setPage(at + 1)}
            className="grid size-8 place-items-center rounded-md border border-border hover:bg-accent disabled:opacity-40"
          >
            <ChevronRight aria-hidden className="size-4" />
          </button>
        </nav>
      )}
    </div>
  )
}
