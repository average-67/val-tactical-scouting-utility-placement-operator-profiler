import { cn } from '@/lib/utils'
import type { TeamSide } from './replay'

type TeamColumnProps = {
  side: TeamSide
  follow?: string
  onFollow: (key: string) => void
}

export function TeamColumn({ side, follow, onFollow }: TeamColumnProps) {
  return (
    <section className="min-w-0">
      <h3 className="mb-2 flex min-h-11 items-center text-label font-semibold">{side.title}</h3>
      <ul className="grid grid-cols-1 gap-1">
        {side.rows.map((r) => (
          <li key={r.key}>
            <button
              type="button"
              aria-pressed={follow === r.key}
              onClick={() => onFollow(r.key)}
              className="flex h-14 w-full press items-center gap-2 rounded-md bg-raised px-2 text-left focus-visible:outline-2 focus-visible:outline-ring"
            >
              <span className="sr-only">Follow {r.dead && 'dead'}</span>
              <span className="relative grid size-10 shrink-0 place-items-center">
                <span className={cn('grid place-items-center', r.dead && 'opacity-35 grayscale')}>
                  {r.picture}
                </span>
                {r.dead && r.back !== undefined && (
                  <span className="absolute font-label text-section font-bold tabular-nums">
                    {r.back}
                  </span>
                )}
              </span>
              <span className={cn('min-w-0 flex-1', r.dead && 'text-muted-foreground')}>
                <span className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-label font-semibold">{r.name}</span>
                  <span className="shrink-0 text-label tabular-nums">{r.score}</span>
                </span>
                <span className="flex h-6 items-center gap-0.5 overflow-hidden">{r.extra}</span>
              </span>
              {r.flag}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
