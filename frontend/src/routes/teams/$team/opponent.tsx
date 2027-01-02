import { createFileRoute, Link } from '@tanstack/react-router'
import { useFilterValues } from '@/api/generated'
import { PageHead } from '@/components/page-head/page-head'
import { NextOpponent } from '@/components/start/next-opponent'
import { TeamList } from '@/components/teams/team-list'
import { buttonVariants } from '@/components/ui/button'
import { useTeamList } from '@/hooks/data/use-teams'
import { backPage, chooseSearch } from '@/lib/nav/choose-search'
import { type Go, staysInTab } from '@/lib/nav/go'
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
  const { from, ...filters } = Route.useSearch()
  const { options, name } = useTeamList()
  const answer = ok(useFilterValues(team, { window: filters.window }).data)
  const met = new Map(answer?.opponents.map((o) => [o.value, o.games]))
  const linkOf = (vs?: string): Go => ({
    ...teamTarget(team, backPage(from), { ...filters, vs }),
    onClick: (e) => staysInTab(e) && rememberMyTeam(vs ?? ''),
  })
  const teams = options
    .filter((t) => t.slug !== team)
    .map((t) => ({
      ...t,
      met: met.get(t.slug)
        ? `${unitCount(met.get(t.slug)!)} against ${name(team)}`
        : answer && `Not met ${filters.window === 'all' ? 'yet' : 'in this window'}`,
    }))
    .sort((a, b) => (met.get(b.slug) ?? 0) - (met.get(a.slug) ?? 0))
  return (
    <div className="mx-auto max-w-325">
      <PageHead
        title={`Who does ${name(team)} play next?`}
        sub="Your own team, or any other. Every page then sets the two side by side."
      >
        <Link {...linkOf()} className={buttonVariants({ variant: 'outline', size: 'touch' })}>
          {filters.vs ? 'No opponent' : `Skip, only scout ${name(team)}`}
        </Link>
      </PageHead>
      <div className="mt-(--g)">
        <NextOpponent team={team} linkOf={linkOf} />
      </div>
      <section aria-label="Choose the next opponent" className="mt-(--g)">
        <TeamList teams={teams} linkOf={linkOf} />
      </section>
    </div>
  )
}
