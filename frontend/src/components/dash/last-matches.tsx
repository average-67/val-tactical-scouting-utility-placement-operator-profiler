import { Link } from '@tanstack/react-router'
import { ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react'
import { type ComponentProps, useState } from 'react'
import type { HistorySeries } from '@/api/generated'
import { MatchRow } from '@/components/history/match-row'
import { Block } from '@/components/shared/layout'
import { TeamBadge } from '@/components/teams/team-badge'
import { Button } from '@/components/ui/button'
import { useLinks } from '@/hooks/use-links'
import { useTeamList } from '@/hooks/use-teams'
import { tipOn } from '@/lib/app/tips'
import type { GlyphName } from '@/lib/game/glyphs'
import type { Go } from '@/lib/nav/go'
import { percentText, xOfN } from '@/lib/stats/shapes'
import type { TipCard } from '@/lib/stats/tip'
import { dateTip } from '@/lib/text/history-text'
import { cn } from '@/lib/utils'

const SERIES = 5
const FORM = 10
const MOST_DOTS = 5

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
  const list = matches.map((s) => s.key).join()
  const [turned, setTurned] = useState({ list, from: 0 })
  const from = turned.list === list ? turned.from : 0
  const turnTo = (start: number) => setTurned({ list, from: start })
  const shown = matches.slice(from, from + SERIES)
  const pages = Math.ceil(matches.length / SERIES)
  const latest = matches.filter((s) => s.won !== null).slice(0, FORM)
  const won = { count: latest.filter((s) => s.won).length, total: latest.length }
  const pastCard = (s: HistorySeries): TipCard => ({
    title: name(s.opponent),
    sub: dateTip(s.date),
    picture: (
      <TeamBadge
        slug={s.opponent}
        tag={options.find((o) => o.slug === s.opponent)?.tag ?? s.opponent.slice(0, 3)}
        className="size-9"
      />
    ),
    value: `${s.score.count}:${s.score.total - s.score.count}`,
    count: s.won ? 'Series won' : 'Series lost',
  })
  return (
    <Block mark={mark} title={title} lead={lead}>
      <p className="-mt-1 mb-2 flex items-center justify-between gap-2 text-label text-muted-foreground">
        <span>
          Won{' '}
          <b
            tabIndex={0}
            {...tipOn(xOfN(won, 'series'))}
            className="rounded-xs font-label text-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            {percentText(won)}
          </b>
        </span>
        {matches.length > SERIES && (
          <span className="-my-1.5 flex items-center">
            <Turn
              label="Newer matches"
              icon={ChevronLeft}
              disabled={from === 0}
              onClick={() => turnTo(from - SERIES)}
            />
            <Pages at={from / SERIES} count={pages} />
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
              {...tipOn(pastCard(s))}
              className={cn(
                'press lift grid h-7 w-full place-items-center pointer-coarse:h-11 rounded-sm font-label text-caption font-bold focus-visible:outline-2 focus-visible:outline-ring',
                s.won ? 'bg-positive/15 text-positive' : 'bg-negative/15 text-negative',
                open === s.key && 'outline-2 outline-current',
              )}
            >
              {s.won ? 'W' : 'L'}
            </Pick>
          </li>
        ))}
      </ul>
      <ul
        className={cn(
          'grid gap-1.5',
          pages > 1 &&
            'grid-rows-[repeat(5,minmax(4.625rem,auto))] @xs:grid-rows-[repeat(5,minmax(3.5rem,auto))]',
        )}
      >
        {shown.map((s) => (
          <li key={s.key}>
            <MatchRow
              s={s}
              go={onOpen ? undefined : links.match(s.key)}
              onPick={onOpen && (() => onOpen(s.key))}
              on={open === s.key}
              news={news?.[s.date]}
            />
          </li>
        ))}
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

type PagesProps = { at: number; count: number }

const Pages = ({ at, count }: PagesProps) => (
  <span className="flex gap-1 text-caption tabular-nums">
    <span className={cn(count <= MOST_DOTS && 'sr-only')}>
      {at + 1}/{count}
    </span>
    {count <= MOST_DOTS &&
      Array.from({ length: count }, (_, i) => (
        <span
          key={i}
          aria-hidden
          className={cn('size-1.5 rounded-full', i === at ? 'bg-foreground' : 'bg-foreground/40')}
        />
      ))}
  </span>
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
