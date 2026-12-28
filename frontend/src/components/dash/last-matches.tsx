import { ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import type { HistorySeries } from '@/api/generated'
import { DateText } from '@/components/shared/date-text'
import { TeamBadge } from '@/components/teams/team-badge'
import { Button } from '@/components/ui/button'
import { useTeamList } from '@/hooks/use-teams'
import { cn } from '@/lib/utils'
import { Panel } from './panel'

const SERIES = 9
const month = (date: string) =>
  new Date(`${date}T12:00`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })

type LastMatchesProps = {
  matches: HistorySeries[]
  open?: string
  onOpen: (key?: string) => void
  className?: string
}

/** The latest series, newest first; the colour of a row is its result. */
export function LastMatches({ matches, open, onOpen, className }: LastMatchesProps) {
  const { name, options } = useTeamList()
  const [from, setFrom] = useState(0)
  const shown = matches.slice(from, from + SERIES)
  return (
    <Panel
      title="Last matches"
      className={className}
      aside={
        matches.length > SERIES && (
          <span className="-my-1.5 flex">
            <Turn
              label="Newer matches"
              icon={ChevronLeft}
              disabled={from === 0}
              onClick={() => setFrom(from - SERIES)}
            />
            <Turn
              label="Older matches"
              icon={ChevronRight}
              disabled={from + SERIES >= matches.length}
              onClick={() => setFrom(from + SERIES)}
            />
          </span>
        )
      }
    >
      <ul className="grid gap-1.5">
        {shown.map((s, i) => {
          const first = i === 0 || month(shown[i - 1].date) !== month(s.date)
          const tone =
            s.won === null
              ? 'border-faint'
              : s.won
                ? 'border-positive to-positive/25'
                : 'border-negative to-negative/25'
          return (
            <li key={s.key}>
              {first && (
                <p className="mt-1 mb-2 flex items-center gap-2 text-label font-medium">
                  <span aria-hidden className="size-1.5 bg-brand" />
                  {month(s.date)}
                </p>
              )}
              <button
                type="button"
                aria-expanded={open === s.key}
                onClick={() => onOpen(open === s.key ? undefined : s.key)}
                className={cn(
                  'press grid w-full grid-cols-[auto_1fr_auto] items-center gap-3 rounded-l-md border-r-3 bg-foreground/4 bg-linear-to-r from-transparent from-40% px-2.5 py-2 text-left hover:bg-foreground/10 focus-visible:outline-2 focus-visible:outline-ring',
                  tone,
                  open === s.key && 'bg-foreground/12',
                )}
              >
                <TeamBadge
                  slug={s.opponent}
                  tag={options.find((o) => o.slug === s.opponent)?.tag ?? s.opponent.slice(0, 3)}
                  className="size-8"
                />
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{name(s.opponent)}</span>
                  <span className="block text-caption text-muted-foreground">
                    <DateText date={s.date} />
                  </span>
                </span>
                <span className="font-label text-section font-bold tabular-nums">
                  {s.score.count}:{s.score.total - s.score.count}
                  <span className="sr-only">
                    , {s.won === null ? 'level' : s.won ? 'won' : 'lost'}
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}

type TurnProps = { label: string; icon: LucideIcon; disabled: boolean; onClick: () => void }

const Turn = ({ label, icon: Icon, disabled, onClick }: TurnProps) => (
  <Button
    variant="ghost"
    size="icon"
    aria-label={label}
    disabled={disabled}
    onClick={onClick}
    className="size-8 max-md:size-11"
  >
    <Icon aria-hidden className="size-4" />
  </Button>
)
