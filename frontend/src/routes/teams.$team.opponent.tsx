import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useFilterValues } from '@/api/generated'
import { PageHead } from '@/components/page-head/page-head'
import { TeamList } from '@/components/teams/team-list'
import { useTeamList } from '@/hooks/use-teams'
import { backPage, chooseSearch } from '@/lib/nav/choose-search'
import { teamTarget } from '@/lib/nav/nav'
import { ok } from '@/lib/query/api'
import { rememberMyTeam } from '@/lib/nav/carry'
import { unitCount } from '@/lib/text/units'

export const Route = createFileRoute('/teams/$team/opponent')({
  validateSearch: chooseSearch,
  component: ChooseOpponent,
})

function ChooseOpponent() {
  const { team } = Route.useParams()
  const navigate = useNavigate()
  const { from, ...filters } = Route.useSearch()
  const { options, name } = useTeamList()
  const answer = ok(useFilterValues(team, { window: filters.window }).data)
  const met = new Map(answer?.opponents.map((o) => [o.value, o.games]))
  const pick = (vs?: string) => {
    rememberMyTeam(vs ?? '')
    navigate(teamTarget(team, backPage(from), { ...filters, vs }))
  }
  const teams = options
    .filter((t) => t.slug !== team)
    .map((t) => ({
      ...t,
      sub: met.get(t.slug)
        ? `${unitCount(met.get(t.slug)!)} against ${name(team)}`
        : `${answer ? `Not met ${filters.window === 'all' ? 'yet' : 'in this window'} · ` : ''}${t.sub}`,
    }))
    .sort((a, b) => (met.get(b.slug) ?? 0) - (met.get(a.slug) ?? 0))
  return (
    <div className="mx-auto max-w-[1300px]">
      <PageHead
        scrim
        title="Choose the next opponent"
        sub={`Pick the team ${name(team)} plays next. Maps, head to head and the match report then set both teams side by side.`}
      >
        {filters.vs && (
          <button
            type="button"
            onClick={() => pick(undefined)}
            className="inline-flex h-8 items-center press rounded-md bg-raised px-3 text-label hover:bg-secondary"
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
