import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { PageHead } from '@/components/page-head/page-head'
import { TeamList } from '@/components/teams/team-list'
import { useTeamList } from '@/hooks/use-teams'
import { teamTarget } from '@/lib/nav/nav'
import { backPage, chooseSearch } from '@/lib/nav/choose-search'

export const Route = createFileRoute('/teams/')({
  validateSearch: chooseSearch,
  component: Teams,
})

function Teams() {
  const navigate = useNavigate()
  const { from, ...filters } = Route.useSearch()
  const all = useTeamList().options

  return (
    <div className="mx-auto max-w-[1300px]">
      <PageHead
        title="Choose the team to scout"
        sub="Pick the team you want to scout. Every page then shows how it plays: maps, utility, the Operator and its habits, each number with the rounds behind it."
      />
      <section aria-label="Pick a team to scout" className="mt-(--g)">
        <TeamList
          teams={all}
          onPick={(team) =>
            navigate(
              teamTarget(team, backPage(from), {
                ...filters,
                vs: filters.vs === team ? undefined : filters.vs,
              }),
            )
          }
        />
      </section>
    </div>
  )
}
