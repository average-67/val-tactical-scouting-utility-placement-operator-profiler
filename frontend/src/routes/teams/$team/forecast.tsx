import { createFileRoute, useNavigate } from '@tanstack/react-router'
import {
  type HistorySeries,
  type ReplayOut,
  useHistory,
  useOverview,
  useReplay,
  useSpots,
} from '@/api/generated'
import { FailedNote } from '@/components/errors/failed-note'
import { Select } from '@/components/filters/select'
import { CallAgents } from '@/components/forecast/call-agents'
import { CallVeto } from '@/components/forecast/call-veto'
import { FindUtility } from '@/components/forecast/find-utility'
import { LastMatches } from '@/components/dash/last-matches'
import { ScoreTile } from '@/components/forecast/score-tile'
import { PageHead, Status } from '@/components/page-head/page-head'
import { Bento, Tile } from '@/components/shared/layout/bento'
import { Block, Note } from '@/components/shared/layout/block'
import { EmptyState } from '@/components/shared/layout/section'
import { Skeleton } from '@/components/ui/skeleton'
import { useDetail, useTeamList } from '@/hooks/data/use-teams'
import { hunts } from '@/lib/forecast/hunts'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { ok } from '@/lib/query/api'
import { mapWithMost } from '@/lib/stats/totals'
import { mapTitle } from '@/lib/text/format'
import { vetoTurns } from '@/lib/veto/turns'

export const Route = createFileRoute('/teams/$team/forecast')({
  validateSearch: pageSearch(...PAGE_KEYS.forecast),
  component: Forecast,
})

const EVERY = { window: 'all' }
const IN_ANY_ORDER = 'In any order, an agent counts when another of their five played it.'

type Kind = 'maps' | 'agents'

const wordsOf = (kind: Kind, team: string, opponent?: string) =>
  kind === 'maps'
    ? ({
        mark: 'pin',
        title: opponent
          ? `Which maps did ${team} and ${opponent} take?`
          : 'Can you call their maps?',
        lead: 'Name a map for each step, then see it beside ours.',
        sub: 'Both sides know the maps already taken. The second bans are left out: we make no call on them.',
      } as const)
    : ({
        mark: 'crosshair',
        title: `Who played which agent for ${team} against ${opponent}?`,
        lead: 'Name an agent for each player, then see it beside ours.',
        sub: 'Our call is the five of their last time on the map. Both sides know the agents of the players before. Maps they had not played before are left out.',
      } as const)

const seriesOf = (list: HistorySeries[], key?: string, vs?: string) =>
  key ? list.find((m) => m.key === key) : (list.find((m) => m.opponent === vs) ?? list.at(0))

function useCalledSeries(team: string, asked: { series?: string; vs?: string }) {
  const index = useHistory(team, EVERY)
  const matches = ok(index.data)?.matches
  const list = matches?.filter((m) => m.replay) ?? []
  const series = seriesOf(list, asked.series, asked.vs)
  const one = useReplay(team, series?.key ?? '', { query: { enabled: !!series } })
  const replay = ok(one.data)
  const now = series && replay?.key === series.key ? replay : undefined
  return { index, matches, list, series, one, replay, now }
}

function Forecast() {
  const { team } = Route.useParams()
  const search = Route.useSearch()
  const navigate = useNavigate()
  const { name } = useTeamList()
  const detail = useDetail(team)
  const found = useCalledSeries(team, search)
  const { index, matches, list, series, now } = found
  const agents = !!now?.maps?.length
  const main = agents && !vetoTurns(now).length ? 'agents' : 'maps'
  const words = (kind: Kind) => wordsOf(kind, name(team), series && name(series.opponent))
  const pick = (key: string) =>
    void navigate({ to: '.', search: { ...search, series: key }, replace: true })
  return (
    <>
      <PageHead sub={`Call what ${name(team)} did in a past series, before you see it.`} />
      {!matches && <Status pending={index.isPending} res={index.data} />}
      {matches && (
        <Bento page="forecast">
          <Tile id="call" span={8} tall>
            <Block {...words(main)}>
              <ChosenSeries found={found} matches={matches} kind={main} team={team} />
            </Block>
          </Tile>
          <Tile id="score" span={4}>
            <ScoreTile team={team} mark="crosshair" anyOrder={IN_ANY_ORDER} />
          </Tile>
          <Tile id="series" span={4}>
            <LastMatches
              mark="shield"
              title="Past series"
              lead="Press a past series to call it."
              matches={list}
              open={series?.key}
              onOpen={pick}
            />
          </Tile>
          {series && now && agents && main === 'maps' && (
            <Tile id="agents" span={12}>
              <Block {...words('agents')}>
                <SeriesCalls
                  key={`${team} ${now.key}`}
                  kind="agents"
                  replay={now}
                  series={series}
                  matches={matches}
                  team={team}
                />
              </Block>
            </Tile>
          )}
          <Tile id="traps" span={12}>
            {detail && <Traps team={team} map={search.map} />}
          </Tile>
        </Bento>
      )}
    </>
  )
}

type ChosenSeriesProps = {
  found: ReturnType<typeof useCalledSeries>
  matches: HistorySeries[]
  kind: Kind
  team: string
}

function ChosenSeries({ found, matches, kind, team }: ChosenSeriesProps) {
  const { list, series, one, replay, now } = found
  const { name } = useTeamList()
  return (
    <>
      {list.length === 0 && <Note>No past series to call yet.</Note>}
      <NoSeries series={series} list={list} team={name(team)} />
      {series && one.isPending && (
        <Skeleton role="status" aria-label="Loading" className="late-in h-116" />
      )}
      {one.data && !replay && <FailedNote res={one.data} />}
      {series && now && (
        <SeriesCalls
          key={`${team} ${now.key}`}
          kind={kind}
          replay={now}
          series={series}
          matches={matches}
          team={team}
        />
      )}
    </>
  )
}

type SeriesCallsProps = {
  kind: Kind
  replay: ReplayOut
  series: HistorySeries
  matches: HistorySeries[]
  team: string
}

function SeriesCalls({ kind, ...props }: SeriesCallsProps) {
  const { vs } = Route.useSearch()
  const { name } = useTeamList()
  return kind === 'agents' ? (
    <CallAgents {...props} vs={vs} />
  ) : (
    <CallVeto {...props} teams={[name(props.team), name(props.series.opponent)]} vs={vs} />
  )
}

type NoSeriesProps = { series?: HistorySeries; list: HistorySeries[]; team: string }

const NoSeries = ({ series, list, team }: NoSeriesProps) =>
  !series &&
  list.length > 0 && (
    <EmptyState
      what="The chosen series is not in the data"
      why={`No series of ${team} that we made a call for matches this address.`}
    />
  )

function Traps({ team, map: asked }: { team: string; map?: string }) {
  const navigate = useNavigate()
  const { name } = useTeamList()
  const maps = ok(useOverview(team, EVERY).data)?.maps ?? []
  const map = asked ?? mapWithMost(maps, (m) => m.rounds.total)
  const missing = !!asked && maps.length > 0 && !maps.some((m) => m.map === asked)
  const spots = useSpots(
    team,
    { ...EVERY, map: map ?? '' },
    { query: { enabled: !!map && !missing } },
  )
  const found = ok(spots.data)
  if (!map) return null
  return (
    <Block
      mark="smoke"
      title={`${name(team)} traps on ${mapTitle(map)}`}
      lead="Mark the map, then see the three spots they use most."
      sub="On defence, out of the rounds that agent played. Abilities cast from the defender spawn and smokes are left out."
      controls={
        <Select
          label="Map"
          idle="Choose a map"
          value={missing ? '' : map}
          required
          options={maps.map((m) => ({ value: m.map, label: mapTitle(m.map) }))}
          onChange={(next) =>
            navigate({ to: '.', search: (s) => ({ ...s, map: next }), replace: true })
          }
        />
      }
    >
      {missing && (
        <EmptyState
          what={`${name(team)} did not play ${mapTitle(map)}`}
          why="Choose another map to look for their traps."
        />
      )}
      {!missing && spots.isPending && (
        <Skeleton role="status" aria-label="Loading" className="late-in h-160" />
      )}
      {spots.data && !found && <FailedNote res={spots.data} />}
      {found &&
        (hunts(found).length ? (
          <FindUtility key={`${team} ${map}`} found={found} map={map} team={name(team)} />
        ) : (
          <Note>No spot there is used often enough to look for.</Note>
        ))}
    </Block>
  )
}
