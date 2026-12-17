import { useTeamList } from '@/hooks/use-teams'
import { useTop } from '@/hooks/use-top'
import { cn } from '@/lib/utils'

type Series = { key: string; date: string; opponent: string }

export function SeriesPicker<T extends Series>({
  matches,
  value,
  onPick,
  note,
}: {
  matches: T[]
  value?: string
  onPick: (key: string) => void
  note: (m: T) => string
}) {
  const { name } = useTeamList()
  const top = useTop(matches, 5)
  return (
    <>
      <ul className="space-y-1">
        {top.rows.map((m) => (
          <li key={m.key}>
            <button
              type="button"
              aria-pressed={value === m.key}
              onClick={() => onPick(m.key)}
              className={cn(
                'flex min-h-11 w-full items-center justify-between gap-3 rounded-md border border-input px-3 text-left hover:border-brand focus-visible:outline-2 focus-visible:outline-ring',
                value === m.key && 'border-primary bg-accent-tint',
              )}
            >
              <span className="min-w-0 truncate">
                {m.date} vs {name(m.opponent)}
              </span>
              <span className="xn shrink-0">{note(m)}</span>
            </button>
          </li>
        ))}
      </ul>
      {top.toggle}
    </>
  )
}
