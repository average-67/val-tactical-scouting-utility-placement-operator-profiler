import { createFileRoute } from '@tanstack/react-router'
import { pageSearch } from '@/lib/nav/page-search'
import { useOverview } from '@/api/generated'
import { EvidenceLine } from '@/components/start/evidence-line'
import { MapsBlock } from '@/components/start/maps-block'
import { HistoryList } from '@/components/history/history-list'
import { Answers } from '@/components/start/answers'
import { PageFilters } from '@/components/filters/page-filters'
import { FlagsBlock } from '@/components/habits/flags-block'
import { GapList } from '@/components/start/start-blocks'
import { PageHead } from '@/components/page-head/page-head'
import { ok } from '@/lib/query/api'
import { scopeOf } from '@/lib/nav/scope'
import { ToolTiles } from '@/components/start/start-sections'
import { useTeamList } from '@/hooks/use-teams'
import { Verdict } from '@/components/shared/layout'
import { Share } from '@/components/shared/share'
import { mapTotals, strongestMap } from '@/lib/stats/totals'
import { mapTitle } from '@/lib/text/format'
import { useStart } from '@/hooks/use-start'

export const Route = createFileRoute('/teams/$team/')({
  validateSearch: pageSearch('window', 'map', 'side', 'vs'),
  component: Start,
})

function Start() {
  const { team, window } = useStart()
  const ovq = useOverview(team, { window })
  const name = useTeamList().name(team)
  const o = ok(ovq.data)
  const maps = o && mapTotals(o.maps).maps
  const best = o && strongestMap(o.maps)
  return (
    <>
      <PageHead
        sub="Their record in the window, the maps they play and the first things to plan for."
        kpis
        title={`Scouting ${name}`}
        scope={scopeOf(ovq.data)}
      />
      <PageFilters keys={['map', 'side']} scope={scopeOf(ovq.data)} defaultWindow="all" />
      <Verdict
        empty="No maps in this window."
        lines={
          maps && maps.total > 0
            ? [
                {
                  lead: `${name} won ${maps.count} of ${maps.total} maps.`,
                  rest: (
                    <>
                      {o.record && (
                        <>
                          Series won: <Share share={o.record} unit="series" percent />.{' '}
                        </>
                      )}
                      {best && (
                        <>
                          Best on {mapTitle(best.map)}: rounds won{' '}
                          <Share share={best.rounds} unit="rounds" percent />.{' '}
                        </>
                      )}
                      The plan below comes first.
                    </>
                  ),
                },
              ]
            : []
        }
      />
      <GapList>
        <EvidenceLine o={ok(ovq.data)} />
        <FlagsBlock team={team} window={window} />
        <Answers window={window} />
        {o && <MapsBlock maps={o.maps} />}
        <h2 className="mt-8 text-section font-semibold">Tools</h2>
        <ToolTiles />
      </GapList>
      <HistoryList team={team} window={window} title="Recent matches" />
    </>
  )
}
