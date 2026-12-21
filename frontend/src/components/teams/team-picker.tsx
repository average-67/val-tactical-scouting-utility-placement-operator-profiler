import { NOT_IN_DATA, rememberMyTeam, useMyTeam } from '@/lib/teams/my-team'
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
    <p role="status" className="no-print mt-4 text-muted-foreground">
      The other team is not in the data, so {what}{' '}
      <Button
        onClick={() => rememberMyTeam('')}
        variant="link"
        className="font-medium underline-offset-2"
      >
        Choose the other team
      </Button>
    </p>
  )
}
