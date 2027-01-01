import { ChevronRight } from 'lucide-react'
import { type HistorySeries, RoundWinner, useHistory } from '@/api/generated'
import { GapChart } from '@/components/shared/charts/gap-chart'
import { GoLink } from '@/components/shared/layout/go'
import { IDLE } from '@/components/filters/filter-panel'
import { Block, Seg, SubHead } from '@/components/shared/layout/block'
import { MapArt } from '@/components/shared/pictures/map-image'
import { TeamBadge } from '@/components/teams/team-badge'
import { useLinks } from '@/hooks/address/use-links'
import { unitCount } from '@/lib/text/units'
import { useChoice } from '@/hooks/address/use-pick'
import { useTeamList } from '@/hooks/data/use-teams'
import { ok } from '@/lib/query/api'
import { HALF, roundShares } from '@/lib/stats/rounds'
import { isSmall, live, percentOf } from '@/lib/stats/shapes'
import { tipOn } from '@/lib/app/tips/tips'
import { shareCard } from '@/lib/stats/tip-cards'
import { mapTitle } from '@/lib/text/format'
import { shortDate } from '@/lib/text/history-text'
import { cn } from '@/lib/utils'

const LATEST = [5, 10, 20]
const CARDS = 5
const EVEN = 50
const LEAST_GAP = 20
const PISTOLS = [1, HALF + 1]

const AFTER_PISTOL = [2, HALF + 2]

const roundKind = (n: number) => {
  if (PISTOLS.includes(n)) return 'Pistol round won'
  return AFTER_PISTOL.includes(n) ? 'Won, the round after the pistol' : 'Rounds won'
}

type PlayedMap = HistorySeries['games'][number] & { key: string; day: string; against: string }

type HalfProps = { m: PlayedMap; from: number }

const HalfRounds = ({ m, from }: HalfProps) => (
  <span className="grid grid-cols-12 gap-0.5">
    {Array.from({ length: HALF }, (_, i) => {
      const n = from + i
      const r = m.rounds.find((x) => x.number === n)
      const won = r?.winner === RoundWinner.team
      return (
        <span
          key={n}
          {...tipOn(r && `Round ${n}: ${won ? 'won' : 'lost'}`)}
          className={cn(
            'relative z-2 h-3 rounded-xs',
            !r ? 'bg-foreground/8' : won ? 'bg-positive' : 'bg-negative/45',
          )}
        />
      )
    })}
  </span>
)

function MapCard({ m }: { m: PlayedMap }) {
  const { name, options } = useTeamList()
  const links = useLinks()
  const lost = m.score.total - m.score.count
  const tag = options.find((o) => o.slug === m.against)?.tag ?? m.against.slice(0, 3)
  return (
    <li className="lift relative isolate flex flex-col gap-3 overflow-hidden rounded-md border border-transparent bg-raised p-3 hover:border-(--line-strong)">
      <span
        aria-hidden
        className="absolute inset-x-0 top-0 -z-10 h-24 [mask-image:linear-gradient(to_bottom_left,black,transparent_75%)] opacity-60"
      >
        <MapArt map={m.map} />
      </span>
      <span className="flex items-start justify-between gap-2">
        <span className="text-label">
          <GoLink
            go={links.match(m.key, m.map)}
            whole
            label={`${mapTitle(m.map)} against ${name(m.against)}, ${m.score.count}:${lost}`}
            className="flex items-center gap-1 text-body font-semibold"
          >
            {mapTitle(m.map)}
            <ChevronRight aria-hidden className="size-4 text-muted-foreground" />
          </GoLink>
          <span className="block text-muted-foreground">{shortDate(m.day)}</span>
        </span>
        <span {...tipOn(`Against ${name(m.against)}`)} className="relative z-2">
          <TeamBadge slug={m.against} tag={tag} className="size-7" />
        </span>
      </span>
      <span
        className={cn(
          'font-label text-kpi font-bold tabular-nums',
          m.won !== null && (m.won ? 'text-positive' : 'text-negative'),
        )}
      >
        {m.score.count}:{lost}
      </span>
      <span aria-hidden className="grid gap-1">
        <HalfRounds m={m} from={1} />
        <HalfRounds m={m} from={HALF + 1} />
      </span>
    </li>
  )
}

export function RoundByRound({ team, window }: { team: string; window?: string }) {
  const matches = ok(useHistory(team, { window }).data)?.matches ?? []
  const maps = matches
    .flatMap((s) =>
      s.games.toReversed().map((g) => ({ ...g, key: s.key, day: s.date, against: s.opponent })),
    )
    .filter((g) => g.rounds.length > 0)
  const choices = [
    ['all', IDLE],
    ...LATEST.filter((n) => n < maps.length).map((n) => [String(n), `Last ${n}`] as const),
  ] as const
  const [counted, setCounted] = useChoice('rounds', choices)
  if (maps.length === 0) return null
  const asked = counted === 'all' ? maps : maps.slice(0, Number(counted))
  const shares = roundShares(asked)
  const chart = {
    beside: 'half',
    least: LEAST_GAP,
    few: 'maps',
    axis: 'Round of the map and how often they win it, in %',
    steps: shares.map((s, i) => {
      const n = i + 1
      return {
        key: String(n),
        label: (
          <span
            className={cn(
              PISTOLS.includes(n) && 'font-bold text-foreground',
              i % 3 !== 0 && '@max-md:invisible',
            )}
          >
            {n}
          </span>
        ),
        gap: live(s) ? percentOf(s) - EVEN : null,
        text: live(s) ? String(percentOf(s)) : '',
        few: isSmall(s),
        tip: shareCard(`Round ${n}`, s, { unit: 'maps', sub: roundKind(n) }),
      }
    }),
  }
  return (
    <Block
      mark="crosshair"
      title="Wins by round"
      lead="The line is half of the maps. Above it: a round they win more often than not. Under the graph: their latest maps, one mark a round, the first half on top."
      sub={`Counted from ${unitCount(asked.length)}. Round 1 and 13 are pistol rounds. Overtime is left out.`}
      controls={<Seg label="Show" value={counted} options={choices} onChange={setCounted} />}
    >
      <div className="hidden @2xl:block">
        <GapChart {...chart} />
      </div>
      <div className="@2xl:hidden">
        <GapChart {...chart} dense />
      </div>
      <div className="mt-5">
        <SubHead>Latest maps</SubHead>
        <ul aria-label="Latest maps" className="grid gap-2 @md:grid-cols-2 @3xl:grid-cols-5">
          {maps.slice(0, CARDS).map((m) => (
            <MapCard key={`${m.key}${m.map}`} m={m} />
          ))}
        </ul>
      </div>
    </Block>
  )
}
