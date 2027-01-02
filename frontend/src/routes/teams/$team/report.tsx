import { createFileRoute } from '@tanstack/react-router'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { withoutMap } from '@/lib/nav/without-map'
import { useFilterValues, useSheet } from '@/api/generated'
import { ALL_GAMES } from '@/lib/nav/window'
import { useTeamList } from '@/hooks/data/use-teams'
import { ReportActions, useReportMeta } from '@/components/report/report'
import { Sheet } from '@/components/report/sheet/sheet'
import { SheetThemePicker } from '@/components/report/sheet/sheet-theme'
import { PageHead, Status } from '@/components/page-head/page-head'
import { NeedOpponent } from '@/components/teams/need-opponent'
import { EmptyState } from '@/components/shared/layout/section'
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
  const q = useSheet(team, { opponent, window: asked }, { query: { enabled: !!opponent } })
  const s = ok(q.data)
  const draftWindow = asked ?? (filters.data ? (fd?.window.key ?? ALL_GAMES) : undefined)
  const window = asked ?? s?.window.key
  const meta = useReportMeta({
    team,
    opponent,
    window: asked,
    filters: fd,
    used: s?.window.key,
  })
  return (
    <>
      <PageHead
        title={opponent ? `${name(team)} vs ${name(opponent)}` : undefined}
        filters={opponent ? [] : undefined}
        sub="The match on one sheet: edit it, print it, take it to the room."
      >
        {opponent && (
          <>
            <ReportActions ready={!!s} />
            <span className="no-print">
              <SheetThemePicker />
            </span>
          </>
        )}
      </PageHead>
      {!opponent && <NeedOpponent />}
      {opponent && <Status pending={q.isPending} res={q.data} />}
      {s && opponent && s.maps.length === 0 && <EmptyState what="No map in the predicted pool" />}
      {s && opponent && draftWindow && s.maps.length > 0 && (
        <Sheet
          maps={s.maps}
          meta={meta}
          team={team}
          opponent={opponent}
          draftOpponent={opponent}
          window={window}
          draftWindow={draftWindow}
        />
      )}
    </>
  )
}
