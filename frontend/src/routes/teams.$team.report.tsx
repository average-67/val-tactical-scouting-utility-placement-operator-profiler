import { createFileRoute } from '@tanstack/react-router'
import { pageSearch } from '@/lib/nav/page-search'
import { useFilterValues, useSheet } from '@/api/generated'
import { WindowKind } from '@/lib/nav/window'
import { useTeamList } from '@/hooks/use-teams'
import { ReportActions, useReportMeta } from '@/components/report/report'
import { Sheet } from '@/components/report/sheet'
import { OpponentField } from '@/components/teams/team-picker'
import { PageHead, Status } from '@/components/page-head/page-head'
import { scopeOf } from '@/lib/nav/scope'
import { ok } from '@/lib/query/api'
import { mapTitle } from '@/lib/text/format'

export const Route = createFileRoute('/teams/$team/report')({
  validateSearch: pageSearch('window', 'vs'),
  component: Report,
})

function Report() {
  const { team } = Route.useParams()
  const { vs: opponent, window: asked } = Route.useSearch()
  const { name } = useTeamList()
  const filters = useFilterValues(team)
  const fd = ok(filters.data)
  const q = useSheet(team, { opponent, window: asked }, { query: { enabled: !!team } })
  const s = ok(q.data)
  const draftWindow = asked ?? (filters.data ? (fd?.window.key ?? WindowKind.all) : undefined)
  const window = asked ?? s?.window.key
  const meta = useReportMeta(team, opponent, asked, fd, s?.window.key)
  return (
    <>
      <PageHead
        title={opponent ? `${name(team)} vs ${name(opponent)}` : name(team)}
        scope={scopeOf(q.data)}
        sub={
          s && s.maps.length > 0
            ? `Maps in the report: ${s.maps.map((m) => mapTitle(m.map)).join(', ')}.`
            : undefined
        }
      >
        <OpponentField label="Opponent" any="Choose opponent" />
        <ReportActions ready={!!s} />
      </PageHead>
      <Status pending={q.isPending} res={q.data} />
      {s && s.maps.length === 0 && (
        <p className="mt-10 text-muted-foreground">No map in the predicted pool.</p>
      )}
      {s && draftWindow && s.maps.length > 0 && (
        <Sheet
          maps={s.maps}
          findings={s.findings}
          meta={meta}
          team={team}
          opponent={opponent}
          draftOpponent={opponent ?? null}
          window={window}
          draftWindow={draftWindow}
        />
      )}
    </>
  )
}
