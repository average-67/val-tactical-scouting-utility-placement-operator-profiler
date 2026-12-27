import { useLocation, useNavigate } from '@tanstack/react-router'
import { PageHead } from '@/components/page-head/page-head'
import { EmptyState } from '@/components/shared/section'
import { usePageSearch, useTeamList } from '@/hooks/use-teams'
import { APP } from '@/lib/game/app'
import { TABS, tabOf, teamTarget } from '@/lib/nav/nav'

/** A page about the play inside a game, opened for a team with results only. */
export function NoDetail({ team }: { team: string }) {
  const { name } = useTeamList()
  const navigate = useNavigate()
  const { window, vs } = usePageSearch()
  const page = useLocation({ select: (l) => tabOf(l.pathname) })
  return (
    <>
      <PageHead title={TABS.find((t) => tabOf(t.to) === page)?.label} filters={[]} />
      <EmptyState
        what={`No ${APP.noDetail} for ${name(team)}`}
        why="GRID gives only results for this team. Its other pages work."
        remove={[
          {
            label: 'Go to Start',
            run: () => navigate(teamTarget(team, undefined, { window, vs })),
          },
        ]}
      />
    </>
  )
}
