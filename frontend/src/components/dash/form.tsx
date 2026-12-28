import type { HistorySeries } from '@/api/generated'
import { useTeamList } from '@/hooks/use-teams'
import { tip } from '@/lib/stats/tip'
import { cn } from '@/lib/utils'

const LAST = 10
const TONE = {
  won: 'border-positive bg-positive/20 text-positive',
  lost: 'border-negative bg-negative/20 text-negative',
  level: 'border-faint bg-foreground/8',
}
type FormProps = { matches: HistorySeries[]; onOpen: (key: string) => void; className?: string }

/** Their form: the last ten series as squares, the newest on the right. */
export function Form({ matches, onOpen, className }: FormProps) {
  const { name } = useTeamList()
  const last = matches.slice(0, LAST).toReversed()
  if (last.length === 0) return null
  const won = last.filter((s) => s.won).length
  return (
    <div className={className}>
      <p className="mb-1.5 flex items-baseline justify-between gap-3 text-label text-muted-foreground">
        Last {last.length} series
        <span>
          won{' '}
          <span className="font-label font-bold text-foreground">
            {won}/{last.length}
          </span>
        </span>
      </p>
      <ul className="flex gap-1">
        {last.map((s) => {
          const result = s.won === null ? 'level' : s.won ? 'won' : 'lost'
          const line = `${name(s.opponent)}, ${result} ${s.score.count}:${s.score.total - s.score.count}`
          return (
            <li key={s.key}>
              <button
                type="button"
                aria-label={line}
                data-tip={tip(line, s.event)}
                onClick={() => onOpen(s.key)}
                className={cn(
                  'press grid h-8 w-6 place-items-center rounded-xs border-b-3 font-label text-label font-bold focus-visible:outline-2 focus-visible:outline-ring',
                  TONE[result],
                )}
              >
                {result[0].toUpperCase()}
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
