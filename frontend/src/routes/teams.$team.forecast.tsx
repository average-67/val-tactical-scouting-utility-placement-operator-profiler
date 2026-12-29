import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { type HistorySeries, useHistory, useOverview, useReplay, useSpots } from '@/api/generated'
import { FailedNote } from '@/components/errors/failed-note'
import { Select } from '@/components/filters/filter-panel'
import { CallVeto } from '@/components/forecast/call-veto'
import { FindUtility } from '@/components/forecast/find-utility'
import { PageHead, Status } from '@/components/page-head/page-head'
import { EmptyState } from '@/components/shared/section'
import { Block, Note } from '@/components/shared/layout'
import { Skeleton } from '@/components/ui/skeleton'
import { useDetail, useTeamList } from '@/hooks/use-teams'
import { hunts } from '@/lib/forecast/hunts'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { ok } from '@/lib/query/api'
import { mapWithMost } from '@/lib/stats/totals'
import { mapTitle } from '@/lib/text/format'
import { shortDate } from '@/lib/text/history-text'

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
  return (
    <>
      <PageHead
        sub={`Call the maps ${name(team)} bans and picks, and where their traps are, before you see it.`}
      />
      {!matches && <Status pending={index.isPending} res={index.data} />}
      {matches && (
        <Block
          className="mt-(--g)"
          mark="pin"
          title="Can you call the maps better than we do?"
          lead="One map each: yours against ours, from earlier series only."
          sub="Both sides know the maps already taken. The second bans are left out: we make no call on them."
          controls={
            list.length > 0 && (
              <Select
                label="Series"
                any="Choose a series"
                value={series?.key ?? ''}
                required
                options={list.map((m) => ({
                  value: m.key,
                  label: `${shortDate(m.date)} vs ${name(m.opponent)}`,
                }))}
                onChange={(key) =>
                  navigate({ to: '.', search: { ...search, series: key }, replace: true })
                }
              />
            )
          }
        >
          {list.length === 0 && <Note>No past series to call yet.</Note>}
          <NoSeries series={series} list={list} team={name(team)} />
          {series && one.isPending && (
            <Skeleton role="status" aria-label="Loading" className="late-in h-110" />
          )}
          {one.data && !replay && <FailedNote res={one.data} />}
          {series && replay && replay.key === series.key && (
            <CallVeto
              key={replay.key}
              replay={replay}
              series={series}
              teams={[name(team), name(series.opponent)]}
            />
          )}
        </Block>
      )}
      {detail && <Traps team={team} map={search.map} />}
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
      className="mt-(--g)"
      mark="smoke"
      title={`Where does ${name(team)} set traps on ${mapTitle(map)}?`}
      lead="Mark the map, then see the three spots they use most."
      sub="On defence, out of the rounds that agent played. Abilities cast from the defender spawn and smokes are left out."
      controls={
        <Select
          label="Map"
          any="Choose a map"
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
          what={`${mapTitle(map)} is not in the data`}
          why={`No games of ${name(team)} on ${mapTitle(map)} with these filters.`}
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
