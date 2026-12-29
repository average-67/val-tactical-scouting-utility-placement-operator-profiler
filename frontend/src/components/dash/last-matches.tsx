import { Link } from '@tanstack/react-router'
import { ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react'
import { type ComponentProps, useState } from 'react'
import type { HistorySeries } from '@/api/generated'
import { MatchRow } from '@/components/history/match-row'
import { Block } from '@/components/shared/layout'
import { Button } from '@/components/ui/button'
import { useLinks } from '@/hooks/use-links'
import { useTeamList } from '@/hooks/use-teams'
import type { GlyphName } from '@/lib/game/glyphs'
import type { Go } from '@/lib/nav/go'
import { shareText } from '@/lib/stats/shapes'
import { tip } from '@/lib/stats/tip'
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
  const { name } = useTeamList()
  const links = useLinks()
  const list = matches.map((s) => s.key).join()
  const [turned, setTurned] = useState({ list, from: 0 })
  const from = turned.list === list ? turned.from : 0
  const turnTo = (start: number) => setTurned({ list, from: start })
  const shown = matches.slice(from, from + SERIES)
  const latest = matches.filter((s) => s.won !== null).slice(0, FORM)
  return (
    <Block mark={mark} title={title} lead={lead}>
      <p className="-mt-1 mb-2 flex items-center justify-between gap-2 text-label text-muted-foreground">
        <span>
          Won{' '}
          <b className="font-label text-foreground">
            {shareText(
              { count: latest.filter((s) => s.won).length, total: latest.length },
              'series',
            )}
          </b>
        </span>
        {matches.length > SERIES && (
          <span className="-my-1.5 flex">
            <Turn
              label="Newer matches"
              icon={ChevronLeft}
              disabled={from === 0}
              onClick={() => turnTo(from - SERIES)}
            />
            <Turn
              label="Older matches"
              icon={ChevronRight}
              disabled={from + SERIES >= matches.length}
              onClick={() => turnTo(from + SERIES)}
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
                      turnTo(SERIES * Math.floor(matches.indexOf(s) / SERIES))
                      onOpen(s.key)
                    }
                  : links.match(s.key)
              }
              on={open === s.key}
              aria-label={`${s.won ? 'Won' : 'Lost'} against ${name(s.opponent)}`}
              data-tip={tip(
                name(s.opponent),
                `${s.won ? 'Won' : 'Lost'}: ${s.score.count}:${s.score.total - s.score.count}`,
              )}
              className={cn(
                'press grid h-7 w-full place-items-center pointer-coarse:h-11 rounded-sm font-label text-caption font-bold focus-visible:outline-2 focus-visible:outline-ring',
                s.won ? 'bg-positive/15 text-positive' : 'bg-negative/15 text-negative',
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
            <li key={s.key} className="flex flex-col">
              {first && (
                <p className="mt-1 mb-2 flex items-center gap-2 text-label font-medium">
                  <span aria-hidden className="size-1.5 bg-brand" />
                  {month(s.date)}
                </p>
              )}
              <MatchRow
                s={s}
                go={onOpen ? undefined : links.match(s.key)}
                onPick={onOpen && (() => onOpen(s.key))}
                on={open === s.key}
                news={news?.[s.date]}
              />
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
