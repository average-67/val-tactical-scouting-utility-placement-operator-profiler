import { createFileRoute } from '@tanstack/react-router'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { useOverview } from '@/api/generated'
import { MapsBlock } from '@/components/start/maps-block'
import { HistoryList } from '@/components/history/history-list'
import { Answer } from '@/components/start/answer'
import { Answers } from '@/components/start/answers'
import { PageFilters } from '@/components/filters/page-filters'
import { FlagsBlock } from '@/components/habits/flags-block'
import { GapList } from '@/components/start/start-blocks'
import { PageHead, Status } from '@/components/page-head/page-head'
import { ok } from '@/lib/query/api'
import { scopeOf } from '@/lib/nav/scope'
import { useDetail, useTeamList } from '@/hooks/use-teams'
import { useStart } from '@/hooks/use-start'

export const Route = createFileRoute('/teams/$team/')({
  validateSearch: pageSearch(...PAGE_KEYS.start),
  component: Start,
})

function Start() {
  const { team, window, map, side } = useStart()
  const ovq = useOverview(team, { window })
  const name = useTeamList().name(team)
  const o = ok(ovq.data)
  const detail = useDetail(team)
  return (
    <>
      <PageHead
        sub="Start here: what to plan for, where they set up, which maps they win."
        map={map}
        title={`Scouting ${name}`}
        scope={scopeOf(ovq.data)}
      />
      <PageFilters keys={['map', 'side']} scope={scopeOf(ovq.data)} />
      {ovq.data && !o ? (
        <Status pending={false} res={ovq.data} />
      ) : (
        <>
          <Answer team={team} window={window} />
          <GapList>
            {detail && (
              <>
                <FlagsBlock team={team} window={window} bothSides={!!side} />
                <Answers window={window} />
              </>
            )}
            {o && (
              <div className="mt-(--g)">
                <MapsBlock maps={o.maps} bothSides={!!side} />
              </div>
            )}
          </GapList>
          <HistoryList team={team} window={window} title="Recent matches" record={false} />
        </>
      )}
    </>
  )
}
