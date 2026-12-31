import { useLocation } from '@tanstack/react-router'
import { useCarriedSearch } from '@/hooks/address/use-carried-search'
import { PageHead } from '@/components/page-head/page-head'
import { EmptyState } from '@/components/shared/layout/section'
import { useTeamList } from '@/hooks/data/use-teams'
import { APP } from '@/lib/game/app'
import { TABS, tabOf, teamTarget } from '@/lib/nav/nav'

export function NoDetail({ team }: { team: string }) {
  const { name } = useTeamList()
  const search = useCarriedSearch(team, true)
  const page = useLocation({ select: (l) => tabOf(l.pathname) })
  return (
    <>
      <PageHead title={TABS.find((t) => tabOf(t.to) === page)?.label} filters={[]} />
      <EmptyState
        what={`No ${APP.noDetail} for ${name(team)}`}
        why="GRID gives only results for this team. Its other pages work."
        next={{ label: 'Go to Start', go: teamTarget(team, undefined, search) }}
      />
    </>
  )
}
