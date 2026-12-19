import { useNavigate } from '@tanstack/react-router'
import { useEffect, useEffectEvent } from 'react'
import { useFilterValues } from '@/api/generated'
import { ok } from '@/lib/query/api'
import { NOT_IN_DATA, rememberMyTeam, useMyTeam } from '@/lib/teams/my-team'
import { type OffReason, useYourTeamOff } from '@/hooks/page-scope'
import type { TeamOption } from '@/lib/teams/team-option'
import { TeamList } from './team-list'
import { usePageSearch, useRouteTeam, useTeamList } from '@/hooks/use-teams'
import { Button } from '@/components/ui/button'

type NeedOpponentProps = { off?: OffReason; missing?: string }

export function NeedOpponent({ off, missing }: NeedOpponentProps) {
  const team = useRouteTeam() ?? ''
  const search = usePageSearch()
  const navigate = useNavigate()
  const teams = useTeamList().options
  const mine = useMyTeam()
  const { verified, window } = useYourTeamOff()
  const met = ok(useFilterValues(team, { window }).data)?.opponents?.map((o) => o.team) ?? []
  const remembered = verified
    ? teams.find((t) => t.slug === mine && t.slug !== team && !off?.(t.slug))?.slug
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
  const rank = (t: TeamOption) =>
    4 * Number(!t.off) + 2 * Number(met.includes(t.slug)) + Number(t.group === scouted?.group)
  const shown = teams
    .filter((t) => t.slug !== team)
    .map((t) => ({ ...t, off: off?.(t.slug) }))
    .sort((a, b) => rank(b) - rank(a))
  return (
    <section aria-label="Pick your team" className="mt-4">
      <TeamList teams={shown} onPick={set} />
      {missing && (
        <p className="mt-4 text-muted-foreground">
          {missing}{' '}
          <Button
            onClick={() => rememberMyTeam(NOT_IN_DATA)}
            variant="link"
            className="font-medium underline-offset-2"
          >
            My team is not in the data
          </Button>
        </p>
      )}
    </section>
  )
}
