import { createFileRoute } from '@tanstack/react-router'
import { pageSearch } from '@/lib/nav/page-search'
import { useOverview } from '@/api/generated'
import { HistoryList } from '@/components/history/history-list'
import { BetweenMapsBlock } from '@/components/overview/between-maps'
import { Body, Strongest } from '@/components/overview/overview-body'
import { strongestMap } from '@/lib/stats/totals'
import { PageHead, Status } from '@/components/page-head/page-head'
import { scopeOf } from '@/lib/nav/scope'
import { useTeamOption } from '@/hooks/use-teams'
import { ok } from '@/lib/query/api'

export const Route = createFileRoute('/teams/$team/overview')({
  validateSearch: pageSearch('window'),
  component: Overview,
})

function Overview() {
  const { team } = Route.useParams()
  const { window } = Route.useSearch()
  const q = useOverview(team, { window })
  const o = ok(q.data)
  const tag = useTeamOption(team)?.tag
  return (
    <>
      <PageHead
        artMap={o && strongestMap(o.maps)?.map}
        artWait={q.isPending}
        sub={
          o ? (
            <Strongest o={o} />
          ) : (
            q.isPending && (
              <span className="invisible">Strongest on Lotus. Rounds won: 58% 62/106 rounds.</span>
            )
          )
        }
        scope={scopeOf(q.data)}
        filters={[]}
      />
      <Status pending={q.isPending} res={q.data} />
      {o && <Body o={o} subject={tag ? { slug: team, tag } : undefined} />}
      {o && <BetweenMapsBlock o={o} />}
      <HistoryList team={team} window={window} title="Recent matches" />
    </>
  )
}
