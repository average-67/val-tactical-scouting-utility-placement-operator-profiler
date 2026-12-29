import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { type HistorySeries, useHistory, useOverview, useReplay, useSpots } from '@/api/generated'
import { FailedNote } from '@/components/errors/failed-note'
import { Select } from '@/components/filters/select'
import { CallVeto } from '@/components/forecast/call-veto'
import { FindUtility } from '@/components/forecast/find-utility'
import { LastMatches } from '@/components/dash/last-matches'
import { ScoreTile } from '@/components/forecast/score-tile'
import { PageHead, Status } from '@/components/page-head/page-head'
import { Bento, Tile } from '@/components/shared/bento'
import { Block, Note } from '@/components/shared/layout'
import { EmptyState } from '@/components/shared/section'
import { Skeleton } from '@/components/ui/skeleton'
import { useDetail, useTeamList } from '@/hooks/use-teams'
import { hunts } from '@/lib/forecast/hunts'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { ok } from '@/lib/query/api'
import { mapWithMost } from '@/lib/stats/totals'
import { mapTitle } from '@/lib/text/format'

export const Route = createFileRoute('/teams/$team/forecast')({
  validateSearch: pageSearch(...PAGE_KEYS.forecast),
  component: Forecast,
})

const EVERY = { window: 'all' }

const seriesOf = (list: HistorySeries[], key?: string, vs?: string) =>
  key ? list.find((m) => m.key === key) : (list.find((m) => m.opponent === vs) ?? list.at(0))

function Forecast() {
  const { team } = Route.useParams()
  const search = Route.useSearch()
  const navigate = useNavigate()
  const { name } = useTeamList()
  const detail = useDetail(team)
  const index = useHistory(team, EVERY)
  const matches = ok(index.data)?.matches
  const list = matches?.filter((m) => m.replay) ?? []
  const series = seriesOf(list, search.series, search.vs)
  const one = useReplay(team, series?.key ?? '', { query: { enabled: !!series } })
  const replay = ok(one.data)
  const pick = (key: string) =>
    void navigate({ to: '.', search: { ...search, series: key }, replace: true })
  return (
    <>
      <PageHead
        sub={`Call the maps ${name(team)} bans and picks, and where their traps are, before you see it.`}
      />
      {!matches && <Status pending={index.isPending} res={index.data} />}
      {matches && (
        <Bento page="forecast">
          <Tile id="call" span={8} tall>
            <Block
              mark="pin"
              title={
                series
                  ? `Which maps did ${name(team)} and ${name(series.opponent)} take?`
                  : 'Can you call their maps?'
              }
              lead="Name a map for each step, then see it beside ours."
              sub="Both sides know the maps already taken. The second bans are left out: we make no call on them."
            >
              {list.length === 0 && <Note>No past series to call yet.</Note>}
              <NoSeries series={series} list={list} team={name(team)} />
              {series && one.isPending && (
                <Skeleton role="status" aria-label="Loading" className="late-in h-116" />
              )}
              {one.data && !replay && <FailedNote res={one.data} />}
              {series && replay && replay.key === series.key && (
                <CallVeto
                  key={replay.key}
                  replay={replay}
                  series={series}
                  matches={matches}
                  team={team}
                  teams={[name(team), name(series.opponent)]}
                  vs={search.vs}
                />
              )}
            </Block>
          </Tile>
          <Tile id="score" span={4}>
            <ScoreTile team={team} mark="crosshair" />
          </Tile>
          <Tile id="series" span={4}>
            <LastMatches
              mark="shield"
              title="Which series?"
              lead="Press a past series to call it."
              matches={list}
              open={series?.key}
              onOpen={pick}
            />
          </Tile>
          <Tile id="traps" span={12}>
            {detail && <Traps team={team} map={search.map} />}
          </Tile>
        </Bento>
      )}
    </>
  )
}

type NoSeriesProps = { series?: HistorySeries; list: HistorySeries[]; team: string }

const NoSeries = ({ series, list, team }: NoSeriesProps) =>
  !series &&
  list.length > 0 && (
    <EmptyState
      what="The chosen series is not in the data"
      why={`No series of ${team} with a recorded veto matches this address.`}
    />
  )

/** Their utility on one map: the one chosen, else the one they played most. */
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
      title={`Where does ${name(team)} set traps on ${mapTitle(map)}?`}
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
          <FindUtility key={map} found={found} map={map} team={name(team)} />
        ) : (
          <Note>No spot there is used often enough to look for.</Note>
        ))}
    </Block>
  )
}
