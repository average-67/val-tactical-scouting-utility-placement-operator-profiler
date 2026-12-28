import { useState } from 'react'
import type { HistorySeries } from '@/api/generated'
import { TeamBadge } from '@/components/teams/team-badge'
import { useTeamList } from '@/hooks/use-teams'
import { DateText } from '@/components/shared/date-text'
import { cn } from '@/lib/utils'
import { SeriesArt, SeriesDetail } from './series-row'

const LATEST = 5

type SeriesCardsProps = { matches: HistorySeries[]; team: string }

/** The latest series as picture cards; one opens its games below. Older ones are reached with the filters. */
export function SeriesCards({ matches, team }: SeriesCardsProps) {
  const { name, options } = useTeamList()
  const [asked, setAsked] = useState<string>()
  const shown = matches.slice(0, LATEST)
  const open = shown.find((s) => s.key === asked)
  return (
    <>
      <ul className="mt-3 grid grid-cols-2 gap-2 @md:grid-cols-3 @[54rem]:grid-cols-5">
        {shown.map((s) => (
          <li key={s.key}>
            <button
              type="button"
              aria-expanded={s === open}
              onClick={() => setAsked(s === open ? undefined : s.key)}
              className={cn(
                'press relative grid h-40 w-full content-between justify-items-start overflow-hidden rounded-md bg-[#10161f] p-3 text-left text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                s === open && 'outline-2 outline-brand',
              )}
            >
              <SeriesArt
                s={s}
                className="absolute inset-0 size-full object-cover object-[50%_18%]"
              />
              <span className="absolute inset-0 bg-linear-to-b from-black/35 via-black/25 to-black/85" />
              <span className="relative grid size-11 place-items-center rounded-md bg-card p-1.5">
                <TeamBadge
                  slug={s.opponent}
                  tag={options.find((o) => o.slug === s.opponent)?.tag ?? s.opponent.slice(0, 3)}
                  className="size-8"
                />
              </span>
              <span className="relative w-full">
                <span className="block font-label text-2xl leading-7 font-bold">
                  {s.score.count} : {s.score.total - s.score.count}
                </span>
                <span className="block truncate font-medium">{name(s.opponent)}</span>
                <span className="block text-caption text-white/80">
                  <DateText date={s.date} />
                </span>
              </span>
              <span
                className={cn(
                  'absolute inset-x-0 bottom-0 h-1',
                  s.won === null ? 'bg-faint' : s.won ? 'bg-positive' : 'bg-negative',
                )}
              />
              <span className="sr-only">
                {s.won === null ? 'level' : s.won ? 'won' : 'lost'}, {s.event}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {open && (
        <div key={open.key} className="soft-in mt-2 rounded-md bg-raised p-3">
          <SeriesDetail s={open} team={team} />
        </div>
      )}
    </>
  )
}
