import { Search, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'

export type TeamOption = { slug: string; name: string; sub: string; group: string }

/** Modal team chooser: search, group chips, one card per team. */
export function TeamPicker({ open, title, teams, current, onPick, onClose }: {
  open: boolean
  title: string
  teams: TeamOption[]
  current?: string
  onPick: (slug: string) => void
  onClose: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const [q, setQ] = useState('')
  const [group, setGroup] = useState('All')
  useEffect(() => {
    const d = ref.current
    if (open && d && !d.open) d.showModal()
    if (!open && d?.open) d.close()
  }, [open])
  const groups = useMemo(() => ['All', ...new Set(teams.map((t) => t.group))], [teams])
  const shown = teams.filter((t) => (group === 'All' || t.group === group) && `${t.name} ${t.sub}`.toLowerCase().includes(q.toLowerCase()))
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className="m-auto w-[min(960px,94vw)] rounded-xl border border-border bg-popover p-0 text-foreground shadow-[0_16px_48px_rgb(0_0_0/0.35)] backdrop:bg-black/50"
    >
      <div className="flex items-center justify-between border-b border-border px-5 py-4">
        <h2 className="text-section font-semibold">{title}</h2>
        <button type="button" aria-label="Close" className="grid size-8 place-items-center rounded-md hover:bg-accent" onClick={onClose}>
          <X className="size-4" />
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-2 px-5 pt-4">
        <label className="flex min-w-60 flex-1 items-center gap-2 rounded-md border border-input bg-background px-3 py-1.5">
          <Search className="size-4 text-faint" />
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search teams" className="w-full bg-transparent outline-none" />
        </label>
        <div className="flex flex-wrap gap-1">
          {groups.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGroup(g)}
              className={`rounded-md border px-2.5 py-1 text-label ${g === group ? 'border-brand bg-accent-tint text-foreground' : 'border-border text-muted-foreground hover:text-foreground'}`}
            >
              {g}
            </button>
          ))}
        </div>
      </div>
      <div className="grid max-h-[60vh] grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-2 overflow-y-auto p-5">
        {shown.map((t) => (
          <button
            key={t.slug}
            type="button"
            onClick={() => onPick(t.slug)}
            className={`rounded-lg border p-3 text-left transition-colors hover:border-brand ${t.slug === current ? 'border-brand bg-accent-tint' : 'border-border bg-card'}`}
          >
            <div className="truncate font-medium">{t.name}</div>
            <div className="mt-1 truncate text-label text-muted-foreground">{t.sub}</div>
          </button>
        ))}
        {shown.length === 0 && <p className="text-muted-foreground">No team matches.</p>}
      </div>
    </dialog>
  )
}
