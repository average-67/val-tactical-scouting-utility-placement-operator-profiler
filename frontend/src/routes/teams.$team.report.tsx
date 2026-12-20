import { createFileRoute } from '@tanstack/react-router'
import { pageSearch } from '@/lib/nav/page-search'
import { useFilterValues, useSheet, WindowKind } from '@/api/generated'
import { LAST_N_OFF, useYourTeamOff } from '@/hooks/page-scope'
import { useTeamList } from '@/hooks/use-teams'
import { ReportActions, useReportMeta } from '@/components/report/report'
import { Sheet } from '@/components/report/sheet'
import { OpponentField } from '@/components/teams/team-picker'
import { PageHead, Status } from '@/components/page-head/page-head'
import { scopeOf } from '@/lib/nav/scope'
import { ok } from '@/lib/query/api'
import { Skeleton } from '@/components/ui/skeleton'

export const Route = createFileRoute('/teams/$team/report')({
  validateSearch: pageSearch('window', 'vs'),
  component: Report,
})

function Report() {
  const { team } = Route.useParams()
  const { vs: opponent, window: asked } = Route.useSearch()
  const { name } = useTeamList()
  const { off, window: listed } = useYourTeamOff()
  const listedQ = useFilterValues(team, { window: listed })
  const met = new Set(ok(listedQ.data)?.opponents?.map((o) => o.team))
  const filters = useFilterValues(team)
  const fd = ok(filters.data)
  const q = useSheet(team, { opponent, window: asked }, { query: { enabled: !!team } })
  const s = ok(q.data)
  const draftWindow = asked ?? (filters.data ? (fd?.meta?.value ?? WindowKind.all) : undefined)
  const window = asked ?? s?.window
  const meta = useReportMeta(team, opponent, asked, fd, s?.window)
  return (
    <>
      <PageHead
        title={opponent ? `${name(team)} vs ${name(opponent)}` : name(team)}
        scope={scopeOf(q.data)}
        sub={opponent ? undefined : `A report on ${name(team)} alone, with no opponent.`}
      >
        {!opponent && listed?.startsWith('last-') ? (
          <span className="text-label text-muted-foreground">{LAST_N_OFF}</span>
        ) : listedQ.data ? (
          <OpponentField
            allowed={(t) => met.has(t) && !off(t)}
            label="Opponent"
            any="Choose opponent"
          />
        ) : (
          <Skeleton className="h-8 w-52" />
        )}
        <ReportActions ready={!!s} />
      </PageHead>
      <Status pending={q.isPending} res={q.data} />
      {s && s.maps.length === 0 && (
        <p className="mt-10 text-muted-foreground">No map in the predicted pool.</p>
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
