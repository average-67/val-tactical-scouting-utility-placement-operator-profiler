import type { HistorySeries } from '@/api/generated'
import { DateText } from '@/components/shared/date-text'
import { GoLink, GoSign } from '@/components/shared/go'
import { useTop } from '@/components/shared/use-top'
import { TeamBadge } from '@/components/teams/team-badge'
import { useLinks } from '@/hooks/use-links'
import { useTeamList } from '@/hooks/use-teams'
import type { Go } from '@/lib/nav/go'
import { dateTip } from '@/lib/text/history-text'
import { cn } from '@/lib/utils'
import { SeriesArt } from './series-art'

const LATEST = 5

const RESULT = {
  won: { word: 'won', line: 'bg-positive' },
  lost: { word: 'lost', line: 'bg-negative' },
  level: { word: 'level', line: 'bg-faint' },
}

const resultOf = ({ won }: HistorySeries) =>
  won === null ? RESULT.level : won ? RESULT.won : RESULT.lost

type SeriesCardProps = { s: HistorySeries; go: Go }

function SeriesCard({ s, go }: SeriesCardProps) {
  const { name, options } = useTeamList()
  const links = useLinks()
  const { word, line } = resultOf(s)
  const opponent = name(s.opponent)
  const rival = options.find((o) => o.slug === s.opponent)
  const lost = s.score.total - s.score.count
  return (
    <li className="lift relative grid h-40 content-between justify-items-start overflow-hidden rounded-md bg-[#10161f] p-3 text-white [--accent-text:#fff] [--muted-foreground:rgb(255_255_255/0.8)] [--ring:#fff]">
      <SeriesArt s={s} className="absolute inset-0 size-full object-cover object-[50%_18%]" />
      <span className="absolute inset-0 bg-linear-to-b from-black/35 via-black/60 to-black/85" />
      <span className="relative grid size-11 place-items-center rounded-md bg-card p-1.5">
        <TeamBadge
          slug={s.opponent}
          tag={rival?.tag ?? s.opponent.slice(0, 3)}
          className="size-8"
        />
      </span>
      <div className="relative w-full">
        <GoLink
          go={go}
          whole
          label={`${opponent}, ${word} ${s.score.count}:${lost}, ${dateTip(s.date)}, ${s.event}`}
          className="font-label text-2xl leading-7 font-bold whitespace-nowrap no-underline"
        >
          {s.score.count} : {lost}
          <GoSign />
        </GoLink>
        <span className="flex">
          <GoLink go={rival && links.team(s.opponent)} className="z-1 truncate font-medium">
            {opponent}
          </GoLink>
        </span>
        <span className="block text-caption text-white/80">
          <DateText date={s.date} />
        </span>
      </div>
      <span className={cn('absolute inset-x-0 bottom-0 h-1', line)} />
    </li>
  )
}

type SeriesCardsProps = { matches: HistorySeries[]; linkOf?: (s: HistorySeries) => Go }

export function SeriesCards({ matches, linkOf }: SeriesCardsProps) {
  const links = useLinks()
  const { rows, toggle } = useTop('matches', matches, LATEST)
  return (
    <>
      <ul className="grid grid-cols-2 gap-2 @md:grid-cols-3 @[54rem]:grid-cols-5">
        {rows.map((s) => (
          <SeriesCard key={s.key} s={s} go={linkOf ? linkOf(s) : links.match(s.key)} />
        ))}
      </ul>
      {toggle}
    </>
  )
}
