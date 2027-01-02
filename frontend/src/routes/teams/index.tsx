import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { useTeams } from '@/api/generated'
import { PageHead, Status } from '@/components/page-head/page-head'
import { FirstPick } from '@/components/start/versus'
import { TeamList } from '@/components/teams/team-list'
import { useTeamList } from '@/hooks/data/use-teams'
import { WHAT } from '@/lib/game/guide'
import { useMyTeam } from '@/lib/nav/carry'
import type { Go } from '@/lib/nav/go'
import { pickTarget } from '@/lib/nav/nav'
import { backPage, chooseSearch } from '@/lib/nav/choose-search'

export const Route = createFileRoute('/teams/')({
  validateSearch: chooseSearch,
  component: Teams,
})

function Teams() {
  const { from, vs } = Route.useSearch()
  const q = useTeams()
  const all = useTeamList().options
  const mine = useMyTeam()
  const [pointed, setPointed] = useState<string>()
  const linkOf = (team: string): Go =>
    from || vs || (mine !== undefined && mine !== team)
      ? pickTarget(team, backPage(from), { vs })
      : { to: '/teams/$team/opponent', params: { team } }

  return (
    <div className="mx-auto max-w-325 lg:-mb-8" data-tip-theme="neutral">
      <PageHead title="Who do you want to scout?" sub={WHAT} />
      <FirstPick pointed={pointed} />
      <Status pending={q.isPending} res={q.data} />
      {all.length > 0 && (
        <section aria-label="Choose a team to scout" className="mt-(--g)">
          <TeamList teams={all} linkOf={linkOf} onPoint={setPointed} />
        </section>
      )}
    </div>
  )
}
