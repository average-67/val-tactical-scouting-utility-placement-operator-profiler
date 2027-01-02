import { createFileRoute } from '@tanstack/react-router'
import { useHistory, useOverview } from '@/api/generated'
import { LastMatches } from '@/components/dash/last-matches'
import { MapVeto, Maps } from '@/components/dash/widgets'
import { PageFilters } from '@/components/filters/page-filters'
import { FlagsBlock } from '@/components/habits/flags-block'
import { PageHead, Status } from '@/components/page-head/page-head'
import { StartOpponent } from '@/components/start/next-opponent'
import { StartKeys } from '@/components/start/start-keys'
import { topTiles } from '@/components/start/top-tiles'
import { Answer, useNextMap, useWaits } from '@/components/start/answer'
import { OperatorPlan, UtilityPlan } from '@/components/start/map-plans'
import { useUs } from '@/components/start/use-us'
import { Bento, Tile } from '@/components/shared/layout/bento'
import { useDetail, useTeamList } from '@/hooks/data/use-teams'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { ALL_GAMES } from '@/lib/nav/window'
import { ok } from '@/lib/query/api'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/teams/$team/')({
  validateSearch: pageSearch(...PAGE_KEYS.start),
  component: Start,
})

function Start() {
  const { team } = Route.useParams()
  const { map, window = ALL_GAMES } = Route.useSearch()
  const ovq = useOverview(team, { window })
  const hq = useHistory(team, { window })
  const matches = ok(hq.data)?.matches ?? []
  const teams = useTeamList()
  const o = ok(ovq.data)
  const waits = useWaits(team, window)
  const detail = useDetail(team)
  const us = useUs(team)
  const { map: plan } = useNextMap(team, us ?? '', window)
  const loading = !waits || hq.isPending || !o
  return (
    <>
      <PageHead
        sub="What to plan for, where they set up, which maps they win."
        map={map}
        title={`Scouting ${teams.name(team)}`}
      />
      <PageFilters keys={['map']} />
      {ovq.data && !o ? (
        <Status pending={false} res={ovq.data} />
      ) : (
        <>
          <Status pending={loading} />
          <Bento page="start" className={cn(loading && 'hidden')}>
            {topTiles({
              answer: <Answer team={team} window={window} matches={matches} />,
              waits: us ? waits : [],
              next: !us && <StartOpponent team={team} window={window} />,
              last: matches.length > 0 && <LastMatches mark="clock" matches={matches} />,
            })}
            {detail && (
              <Tile id="keys" span={12}>
                <StartKeys team={team} window={window} vs={us} />
              </Tile>
            )}
            {detail && (
              <Tile id="utility" span={12}>
                <UtilityPlan team={team} window={window} map={map} plan={plan} />
              </Tile>
            )}
            {detail && (
              <Tile id="operator" span={12}>
                <OperatorPlan key={map} team={team} window={window} map={map} plan={plan} />
              </Tile>
            )}
            {detail && (
              <Tile id="differ" span={12}>
                <FlagsBlock team={team} window={window} cut={!!map} />
              </Tile>
            )}
            <Tile id="veto" span={8}>
              <MapVeto team={team} window={window} />
            </Tile>
            {o && (
              <Tile id="maps" span={4}>
                <Maps maps={o.maps} />
              </Tile>
            )}
          </Bento>
        </>
      )}
    </>
  )
}
