import { Link } from '@tanstack/react-router'
import { ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react'
import { type ComponentProps, useState } from 'react'
import type { HistorySeries } from '@/api/generated'
import { DateText } from '@/components/shared/date-text'
import { Block } from '@/components/shared/layout'
import { TeamBadge } from '@/components/teams/team-badge'
import { Button } from '@/components/ui/button'
import { useLinks } from '@/hooks/use-links'
import { useTeamList } from '@/hooks/use-teams'
import type { GlyphName } from '@/lib/game/glyphs'
import type { Go } from '@/lib/nav/go'
import { cn } from '@/lib/utils'

const SERIES = 5
const FORM = 10
const month = (date: string) =>
  new Date(`${date}T12:00`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })

type LastMatchesProps = {
  matches: HistorySeries[]
  open?: string
  /** picks a series here; without it each one opens its match page */
  onOpen?: (key: string) => void
  mark: GlyphName
  title?: string
  lead?: string
  /** what was new for the team, by day */
  news?: Record<string, string>
}

/** The latest series, newest first; the colour of a score is its result. */
export function LastMatches({
  matches,
  open,
  onOpen,
  mark,
  title = 'Last matches',
  lead = 'Each one opens the whole match.',
  news,
}: LastMatchesProps) {
  const { name, options } = useTeamList()
  const links = useLinks()
  const [from, setFrom] = useState(0)
  const shown = matches.slice(from, from + SERIES)
  const latest = matches.filter((s) => s.won !== null).slice(0, FORM)
  return (
    <Block mark={mark} title={title} lead={lead}>
      <p className="-mt-1 mb-2 flex items-center justify-between gap-2 text-label text-muted-foreground">
        <span>
          <b className="font-label text-foreground">
            {latest.filter((s) => s.won).length}/{latest.length}
          </b>{' '}
          won
        </span>
        {matches.length > SERIES && (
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
        )}
      </p>
      <ul
        aria-label="Form, newest first"
        className="mb-3 grid grid-cols-5 gap-1 @[17.5rem]:grid-cols-10"
      >
        {latest.map((s) => (
          <li key={s.key}>
            <Pick
              go={
                onOpen
                  ? () => {
                      setFrom(SERIES * Math.floor(matches.indexOf(s) / SERIES))
                      onOpen(s.key)
                    }
                  : links.match(s.key)
              }
              on={open === s.key}
              aria-label={`${s.won ? 'Won' : 'Lost'} against ${name(s.opponent)}`}
              data-tip={`${name(s.opponent)}\n${s.score.count}:${s.score.total - s.score.count}`}
              className={cn(
                'press grid h-7 w-full place-items-center pointer-coarse:h-10 rounded-sm font-label text-caption font-bold hover:brightness-125 focus-visible:outline-2 focus-visible:outline-ring',
                s.won ? 'bg-positive/20 text-positive' : 'bg-negative/20 text-negative',
                open === s.key && 'outline-2 outline-current',
              )}
            >
              {s.won ? 'W' : 'L'}
            </Pick>
          </li>
        ))}
      </ul>
      <ul className="grid gap-1.5">
        {shown.map((s, i) => {
          const first = i === 0 || month(shown[i - 1].date) !== month(s.date)
          return (
            <li key={s.key}>
              {first && (
                <p className="mt-1 mb-2 flex items-center gap-2 text-label font-medium">
                  <span aria-hidden className="size-1.5 bg-brand" />
                  {month(s.date)}
                </p>
              )}
              <Pick
                go={onOpen ? () => onOpen(s.key) : links.match(s.key)}
                on={open === s.key}
                className={cn(
                  'press grid w-full grid-cols-[auto_1fr_auto] items-center gap-3 rounded-md bg-raised px-2.5 py-2 text-left hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring',
                  open === s.key && 'bg-secondary',
                )}
              >
                <TeamBadge
                  slug={s.opponent}
                  tag={options.find((o) => o.slug === s.opponent)?.tag ?? s.opponent.slice(0, 3)}
                  className="size-8"
                />
                <span className="min-w-0">
                  <span className="block leading-5 font-semibold text-pretty">
                    {name(s.opponent)}
                  </span>
                  <span className="block text-caption text-muted-foreground">
                    <DateText date={s.date} />
                    {news?.[s.date] && `, ${news[s.date]}`}
                  </span>
                </span>
                <span
                  className={cn(
                    'font-label text-section font-bold tabular-nums',
                    s.won !== null && (s.won ? 'text-positive' : 'text-negative'),
                  )}
                >
                  {s.score.count}:{s.score.total - s.score.count}
                  <span className="sr-only">
                    , {s.won === null ? 'level' : s.won ? 'won' : 'lost'}
                  </span>
                </span>
              </Pick>
            </li>
          )
        })}
      </ul>
    </Block>
  )
}

type PickProps = Omit<ComponentProps<'button'>, 'onClick'> & { go: Go | (() => void); on: boolean }

const Pick = ({ go, on, ...look }: PickProps) =>
  typeof go === 'function' ? (
    <button type="button" aria-pressed={on} onClick={go} {...look} />
  ) : (
    <Link {...go} {...(look as ComponentProps<'a'>)} />
  )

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
