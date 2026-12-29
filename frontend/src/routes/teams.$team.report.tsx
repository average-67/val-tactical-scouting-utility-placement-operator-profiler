import { createFileRoute } from '@tanstack/react-router'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { withoutMap } from '@/lib/nav/without-map'
import { useFilterValues, useSheet } from '@/api/generated'
import { WindowKind } from '@/lib/nav/window'
import { useTeamList } from '@/hooks/use-teams'
import { ReportActions, useReportMeta } from '@/components/report/report'
import { Sheet } from '@/components/report/sheet'
import { SheetThemePicker } from '@/components/report/sheet-theme'
import { PageHead, Status } from '@/components/page-head/page-head'
import { Card } from '@/components/ui/card'
import { scopeOf } from '@/lib/nav/scope'
import { ok } from '@/lib/query/api'

export const Route = createFileRoute('/teams/$team/report')({
  validateSearch: pageSearch(...PAGE_KEYS.report),
  search: withoutMap,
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
        filters={[]}
        sub="Everything for the match on one sheet: edit it, print it, take it to the room."
      >
        <ReportActions ready={!!s} />
        <span className="no-print">
          <SheetThemePicker />
        </span>
      </PageHead>
      <Status pending={q.isPending} res={q.data} />
      {s && s.maps.length === 0 && (
        <Card className="mt-(--g) p-4 text-muted-foreground">No map in the predicted pool.</Card>
      )}
      {s && draftWindow && s.maps.length > 0 && (
        <Sheet
          maps={s.maps}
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
