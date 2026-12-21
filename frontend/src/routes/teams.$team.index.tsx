import { createFileRoute } from '@tanstack/react-router'
import { pageSearch } from '@/lib/nav/page-search'
import { useOverview } from '@/api/generated'
import { EvidenceLine } from '@/components/start/evidence-line'
import { SeenMost } from '@/components/start/seen-most'
import { Answers } from '@/components/start/answers'
import { PageFilters } from '@/components/filters/page-filters'
import { FlagsBlock } from '@/components/habits/flags-block'
import { GapList } from '@/components/start/start-blocks'
import { PageHead } from '@/components/page-head/page-head'
import { ok } from '@/lib/query/api'
import { scopeOf } from '@/lib/nav/scope'
import { ToolTiles } from '@/components/start/start-sections'
import { useTeamList } from '@/hooks/use-teams'
import { useStart } from '@/hooks/use-start'

export const Route = createFileRoute('/teams/$team/')({
  validateSearch: pageSearch('window', 'map', 'side', 'vs'),
  component: Start,
})

function Start() {
  const { team, window } = useStart()
  const ovq = useOverview(team, { window })
  const name = useTeamList().name(team)
  return (
    <>
      <PageHead kpis title={`Scouting ${name}`} scope={scopeOf(ovq.data)} />
      <PageFilters keys={['map', 'side']} scope={scopeOf(ovq.data)} defaultWindow="all" />
      <GapList>
        <EvidenceLine o={ok(ovq.data)} />
        <FlagsBlock team={team} window={window} />
        <SeenMost team={team} window={window} />
        <Answers window={window} />
        <h2 className="mt-8 text-section font-semibold">Tools</h2>
        <ToolTiles />
      </GapList>
    </>
  )
}
