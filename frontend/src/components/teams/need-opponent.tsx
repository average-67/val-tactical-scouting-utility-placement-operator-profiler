import { useMatch, useNavigate } from '@tanstack/react-router'
import { useEffect, useEffectEvent, useState } from 'react'
import { keep, keptHere } from '@/lib/app/kept'
import { NOT_IN_DATA, rememberMyTeam, useMyTeam } from '@/lib/nav/carry'
import { useOpponentMaps } from '@/hooks/page-scope'
import { type Go, staysInTab } from '@/lib/nav/go'
import type { TeamOption } from '@/lib/teams/team-option'
import { CLOUD9 } from '@/lib/teams/team-option'
import { TeamList } from './team-list'
import { usePageSearch, useRouteTeam, useTeamList } from '@/hooks/use-teams'
import { Button } from '@/components/ui/button'

type NeedOpponentProps = { missing?: string }

const LIST = 'opponent list'

export function NeedOpponent({ missing }: NeedOpponentProps) {
  const team = useRouteTeam() ?? ''
  const search = usePageSearch()
  // '.' is the page this list is on, also when a link to another page was clicked just before.
  const from = useMatch({ strict: false }).fullPath
  const navigate = useNavigate({ from })
  const teams = useTeamList().options
  const mine = useMyTeam() ?? CLOUD9
  const { verified, maps: met } = useOpponentMaps()
  const [cameBack] = useState(() => !!keptHere(LIST))
  useEffect(() => keep(LIST, true), [])
  const remembered =
    verified && !cameBack ? teams.find((t) => t.slug === mine && t.slug !== team)?.slug : undefined
  const fill = useEffectEvent((vs: string) =>
    navigate({ to: '.', search: { ...search, vs }, replace: true }),
  )
  useEffect(() => {
    if (remembered) fill(remembered)
  }, [remembered])
  const linkOf = (vs: string): Go => ({
    from,
    to: '.',
    search: { ...search, vs },
    onClick: (e) => {
      if (!staysInTab(e)) return
      rememberMyTeam(vs)
      const main = document.querySelector<HTMLElement>('main')
      if (main) {
        main.tabIndex = -1
        main.focus({ preventScroll: true })
      }
    },
  })
  const scouted = teams.find((t) => t.slug === team)
  const rank = (t: TeamOption) => 2 * Number(met.has(t.slug)) + Number(t.group === scouted?.group)
  const shown = teams.filter((t) => t.slug !== team).sort((a, b) => rank(b) - rank(a))
  return (
    <section aria-label="Choose the other team" className="mt-4">
      <TeamList teams={shown} linkOf={linkOf} />
      {missing && (
        <div className="mt-4 text-muted-foreground">
          <p>{missing}</p>
          <Button
            onClick={() => rememberMyTeam(NOT_IN_DATA)}
            variant="outline"
            size="touch"
            className="mt-3 text-foreground"
          >
            The other team is not in the data
          </Button>
        </div>
      )}
    </section>
  )
}
