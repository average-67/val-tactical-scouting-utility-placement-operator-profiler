import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { PageHead } from '@/components/page-head/page-head'
import { TeamList } from '@/components/teams/team-list'
import { useTeamList } from '@/hooks/use-teams'
import { isPage, type PageName, teamTarget } from '@/lib/nav/nav'
import { pageSearch } from '@/lib/nav/page-search'

const everyFilter = pageSearch(
  'window',
  'vs',
  'against',
  'map',
  'side',
  'player',
  'agent',
  'ability',
  'weapon',
)

export const Route = createFileRoute('/teams/')({
  validateSearch: (raw: Record<string, unknown>) => {
    const from = typeof raw.from === 'string' ? raw.from : undefined
    return {
      ...everyFilter(raw),
      ...(from && isPage(from.slice(1)) ? { from: from as `/${PageName}` } : {}),
    }
  },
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
        sub="Pick the opponent you are preparing for. Every page then shows how they play: maps, utility, the Operator and their habits, each number with the rounds behind it. Pick Cloud9 to scout yourselves."
      />
      <section aria-label="Pick a team to scout" className="mt-4">
        <TeamList
          teams={all}
          onPick={(team) =>
            navigate(teamTarget(team, from && (from.slice(1) as PageName), filters))
          }
        />
      </section>
    </div>
  )
}
