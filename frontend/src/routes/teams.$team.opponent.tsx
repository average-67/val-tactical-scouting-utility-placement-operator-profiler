import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useFilterValues } from '@/api/generated'
import { useCarry } from '@/lib/nav/carry'
import { PageHead } from '@/components/page-head/page-head'
import { TeamList } from '@/components/teams/team-list'
import { useTeamList } from '@/hooks/use-teams'
import { backPage, chooseSearch } from '@/lib/nav/choose-search'
import { teamTarget } from '@/lib/nav/nav'
import { ok } from '@/lib/query/api'
import { rememberMyTeam } from '@/lib/teams/my-team'

export const Route = createFileRoute('/teams/$team/opponent')({
  validateSearch: chooseSearch,
  component: ChooseOpponent,
})

function ChooseOpponent() {
  const { team } = Route.useParams()
  const navigate = useNavigate()
  const { from, ...filters } = Route.useSearch()
  const { options, name } = useTeamList()
  const met = new Map(
    (ok(useFilterValues(team, { window: filters.window }).data)?.opponents ?? []).map((o) => [
      o.value,
      o.maps,
    ]),
  )
  const pick = (vs?: string) => {
    useCarry.getState().set('vs', vs)
    rememberMyTeam(vs ?? '')
    navigate(teamTarget(team, backPage(from), { ...filters, vs }))
  }
  const teams = options
    .filter((t) => t.slug !== team)
    .map((t) => ({
      ...t,
      sub: met.get(t.slug)
        ? `${met.get(t.slug)} ${met.get(t.slug) === 1 ? 'map' : 'maps'} against ${name(team)}`
        : `Not met in the window · ${t.sub}`,
    }))
    .sort((a, b) => (met.get(b.slug) ?? 0) - (met.get(a.slug) ?? 0))
  return (
    <div className="mx-auto max-w-[1300px]">
      <PageHead
        scrim
        title="Choose the next opponent"
        sub={`Pick the team ${name(team)} plays next. Map veto, head to head, counters and the match report then set both teams side by side.`}
      >
        {filters.vs && (
          <button
            type="button"
            onClick={() => pick(undefined)}
            className="inline-flex h-8 items-center rounded-md border border-input px-3 text-label transition-colors hover:border-brand hover:bg-accent-tint"
          >
            No opponent
          </button>
        )}
      </PageHead>
      <section aria-label="Pick the next opponent" className="mt-(--g)">
        <TeamList teams={teams} onPick={pick} />
      </section>
    </div>
  )
}
