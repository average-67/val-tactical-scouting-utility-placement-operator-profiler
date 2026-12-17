import { createFileRoute } from '@tanstack/react-router'
import { pageSearch } from '@/lib/nav/page-search'
import { useFilterValues, useSheet } from '@/api/generated'
import { useYourTeamOff } from '@/hooks/page-scope'
import { ReportActions, useReportMeta } from '@/components/report/report'
import { Sheet } from '@/components/report/sheet'
import { NeedOpponent } from '@/components/teams/need-opponent'
import { AloneButton, NotInData, OpponentField, useVersus } from '@/components/teams/team-picker'
import { NOT_IN_DATA } from '@/lib/teams/my-team'
import { PageHead, scopeOf, Status } from '@/components/page-head/page-head'
import { ok } from '@/lib/query/api'

export const Route = createFileRoute('/teams/$team/report')({
  validateSearch: pageSearch('window', 'vs', 'solo'),
  component: Report,
})

function Report() {
  const { team } = Route.useParams()
  const { vs: opponent, window: asked } = Route.useSearch()
  const { missing, solo, title: head } = useVersus()
  const { off, ready } = useYourTeamOff()
  const filters = useFilterValues(team)
  const fd = ok(filters.data)
  const wanted = !!opponent || missing || solo
  const q = useSheet(team, { opponent, window: asked }, { query: { enabled: !!team && wanted } })
  const s = ok(q.data)
  const draftWindow = asked ?? (filters.data ? (fd?.meta?.value ?? 'all') : undefined)
  const window = asked ?? s?.scope.window
  const meta = useReportMeta(team, opponent, asked, fd, s?.scope.window)
  return (
    <>
      <PageHead
        title={head}
        scope={scopeOf(q.data)}
        sub={
          solo
            ? `A report on ${head} alone, with no opponent.`
            : wanted
              ? undefined
              : 'The match report is a printable plan for the desk. For each map of the series it shows their Operator, utility and defaults against your team, ready to edit and print.'
        }
      >
        {wanted && (
          <>
            <OpponentField off={off} />
            {!solo && <AloneButton />}
            <ReportActions ready={!!s} />
          </>
        )}
      </PageHead>
      {missing && <NotInData what="this report leaves out where your casts meet theirs." />}
      {!wanted && ready && (
        <>
          <NeedOpponent
            off={off}
            missing="If your team is not in the list, the report still works and leaves out where your casts meet theirs."
          />
          <AloneButton />
        </>
      )}
      {wanted && <Status pending={q.isPending} res={q.data} />}
      {s && s.maps.length === 0 && (
        <p className="mt-10 text-muted-foreground">No map in the predicted pool.</p>
      )}
      {s && draftWindow && s.maps.length > 0 && (
        <Sheet
          maps={s.maps}
          meta={solo ? meta : { ...meta, opponent: meta.opponent ?? 'your team' }}
          team={team}
          opponent={opponent}
          draftOpponent={opponent ?? (solo ? null : NOT_IN_DATA)}
          window={window}
          draftWindow={draftWindow}
        />
      )}
    </>
  )
}
