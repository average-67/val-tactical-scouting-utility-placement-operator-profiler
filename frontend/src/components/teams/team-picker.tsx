import { NOT_IN_DATA, rememberMyTeam, useMyTeam } from '@/lib/nav/carry'
import { usePageSearch, useRouteTeam, useTeamList } from '@/hooks/use-teams'
import { Button } from '@/components/ui/button'

export function useVersus() {
  const team = useRouteTeam() ?? ''
  const search = usePageSearch()
  const { name } = useTeamList()
  const mine = useMyTeam()
  const missing = !search.vs && mine === NOT_IN_DATA
  return {
    missing,
    title: search.vs
      ? `${name(team)} vs ${name(search.vs)}`
      : missing
        ? `${name(team)} vs an opponent not in the data`
        : undefined,
  }
}

type NotInDataProps = { what: string }

export function NotInData({ what }: NotInDataProps) {
  return (
    <div role="status" className="no-print mt-4 text-muted-foreground">
      <p>The other team is not in the data, so {what}</p>
      <Button
        onClick={() => rememberMyTeam('')}
        variant="outline"
        size="touch"
        className="mt-3 text-foreground"
      >
        Choose the other team
      </Button>
    </div>
  )
}
