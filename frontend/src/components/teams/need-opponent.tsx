import { useMatch, useNavigate } from '@tanstack/react-router'
import { useEffect, useEffectEvent } from 'react'
import { NOT_IN_DATA, rememberMyTeam, useMyTeam } from '@/lib/nav/carry'
import { useOpponentMaps } from '@/hooks/page-scope'
import type { TeamOption } from '@/lib/teams/team-option'
import { CLOUD9 } from '@/lib/teams/team-option'
import { TeamList } from './team-list'
import { usePageSearch, useRouteTeam, useTeamList } from '@/hooks/use-teams'
import { Button } from '@/components/ui/button'

type NeedOpponentProps = { missing?: string }

export function NeedOpponent({ missing }: NeedOpponentProps) {
  const team = useRouteTeam() ?? ''
  const search = usePageSearch()
  // '.' is the page this list is on, also when a link to another page was clicked just before.
  const navigate = useNavigate({ from: useMatch({ strict: false }).fullPath })
  const teams = useTeamList().options
  const mine = useMyTeam() ?? CLOUD9
  const { verified, maps: met } = useOpponentMaps()
  const remembered = verified
    ? teams.find((t) => t.slug === mine && t.slug !== team)?.slug
    : undefined
  const fill = useEffectEvent((vs: string) =>
    navigate({ to: '.', search: { ...search, vs }, replace: true }),
  )
  useEffect(() => {
    if (remembered) fill(remembered)
  }, [remembered])
  const set = (vs: string) => {
    rememberMyTeam(vs)
    navigate({ to: '.', search: { ...search, vs } })
    const main = document.querySelector<HTMLElement>('main')
    if (main) {
      main.tabIndex = -1
      main.focus({ preventScroll: true })
    }
  }
  const scouted = teams.find((t) => t.slug === team)
  const rank = (t: TeamOption) => 2 * Number(met.has(t.slug)) + Number(t.group === scouted?.group)
  const shown = teams.filter((t) => t.slug !== team).sort((a, b) => rank(b) - rank(a))
  return (
    <section aria-label="Choose the other team" className="mt-4">
      <TeamList teams={shown} onPick={set} />
      {missing && (
        <p className="mt-4 text-muted-foreground">
          {missing}{' '}
          <Button
            onClick={() => rememberMyTeam(NOT_IN_DATA)}
            variant="link"
            className="font-medium underline-offset-2"
          >
            The other team is not in the data
          </Button>
        </p>
      )}
    </section>
  )
}
