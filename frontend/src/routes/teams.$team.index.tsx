import { createFileRoute } from '@tanstack/react-router'
import { type HistorySeries, useHistory, useOverview } from '@/api/generated'
import { LastMatches } from '@/components/dash/last-matches'
import { MapVeto, Maps, Openings, Players, Rounds, TopRifle } from '@/components/dash/widgets'
import { PageFilters } from '@/components/filters/page-filters'
import { FlagsBlock } from '@/components/habits/flags-block'
import { PageHead, Status } from '@/components/page-head/page-head'
import { Answer, useWaits } from '@/components/start/answer'
import { PictureTile } from '@/components/shared/hero'
import { Bento, Tile } from '@/components/shared/bento'
import { useStart } from '@/hooks/use-start'
import { useDetail, useTeamList } from '@/hooks/use-teams'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { scopeOf } from '@/lib/nav/scope'
import { ok } from '@/lib/query/api'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/teams/$team/')({
  validateSearch: pageSearch(...PAGE_KEYS.start),
  component: Start,
})

function Start() {
  const { team, window, side } = useStart()
  const { map } = Route.useSearch()
  const ovq = useOverview(team, { window })
  const hq = useHistory(team, { window })
  const matches = ok(hq.data)?.matches ?? []
  const teams = useTeamList()
  const o = ok(ovq.data)
  const waits = useWaits(team, window)
  const detail = useDetail(team)
  const loading = !waits || hq.isPending || !o
  return (
    <>
      <PageHead
        sub="Start here: what to plan for, where they set up, which maps they win."
        map={map}
        title={`Scouting ${teams.name(team)}`}
        scope={scopeOf(ovq.data)}
      />
      <PageFilters keys={['map', 'side']} scope={scopeOf(ovq.data)} />
      {ovq.data && !o ? (
        <Status pending={false} res={ovq.data} />
      ) : (
        <>
          <Status pending={loading} />
          {/* drawn out of sight until its first rows are known, so that nothing jumps */}
          <Bento page="start" className={cn(loading && 'hidden')}>
            {topTiles({ team, window, waits, matches })}
            {o && (
              <Tile id="rounds" span={6}>
                <Rounds o={o} team={team} window={window} cut={!!(map || side)} />
              </Tile>
            )}
            {detail && (
              <Tile id="rifle" span={6}>
                <TopRifle team={team} window={window} map={map} />
              </Tile>
            )}
            {detail && (
              <Tile id="differ" span={12}>
                <FlagsBlock team={team} window={window} bothSides={!!side} />
              </Tile>
            )}
            {detail && (
              <Tile id="fights" span={6}>
                <Players team={team} window={window} map={map} />
              </Tile>
            )}
            {o && (
              <Tile id="maps" span={6}>
                <Maps maps={o.maps} />
              </Tile>
            )}
            <Tile id="veto" span={detail ? 8 : 12}>
              <MapVeto team={team} window={window} />
            </Tile>
            {detail && (
              <Tile id="openings" span={4}>
                <Openings team={team} window={window} map={map} />
              </Tile>
            )}
          </Bento>
        </>
      )}
    </>
  )
}

type TopTilesProps = {
  team: string
  window: string
  waits: ReturnType<typeof useWaits>
  matches: HistorySeries[]
}

function topTiles({ team, window, waits, matches }: TopTilesProps) {
  const short = matches.length > 0 && matches.length < 4
  const alone = waits?.length === 0
  const [first, second] = (waits ?? []).map((w, i) => (
    <Tile
      key={`waits-${i + 1}`}
      id={`waits-${i + 1}`}
      span={short && waits?.length === 1 ? 6 : 3}
      tall={!short && waits?.length === 1}
    >
      <PictureTile {...w} />
    </Tile>
  ))
  const last = matches.length > 0 && (
    <Tile key="matches" id="matches" span={short ? (alone ? 12 : 6) : 3} tall={!short}>
      <LastMatches mark="clock" matches={matches} />
    </Tile>
  )
  return [
    <Tile key="answer" id="answer" span={alone ? (short ? 12 : 9) : 6} tall narrow="row">
      <Answer team={team} window={window} />
    </Tile>,
    ...(short ? [last, first] : [first, last]),
    second,
  ]
}
