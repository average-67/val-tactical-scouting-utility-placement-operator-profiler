import { createFileRoute } from '@tanstack/react-router'
import { pageSearch } from '@/lib/nav/page-search'
import { useOverview } from '@/api/generated'
import { HistoryList } from '@/components/history/history-list'
import { Body } from '@/components/overview/overview-body'
import { PageHead, scopeOf, Status } from '@/components/page-head/page-head'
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
  return (
    <>
      <PageHead art={false} scope={scopeOf(q.data)} filters={[]} />
      <Status pending={q.isPending} res={q.data} />
      {o && <Body o={o} />}
      <HistoryList team={team} window={window} title="Recent matches" />
    </>
  )
}
