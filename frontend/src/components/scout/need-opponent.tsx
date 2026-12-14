import { useNavigate } from '@tanstack/react-router'
import { useEffect, useEffectEvent } from 'react'
import { NOT_IN_DATA, rememberMyTeam, useMyTeam, YOURS } from '@/lib/my-team'
import { type OffReason, useYourTeamOff } from '@/lib/page-scope'
import { useTeamAsk } from '@/lib/team-dialog'
import type { TeamOption } from './team-grid'
import { TeamList } from './team-list'
import { usePageSearch, useRouteTeam, useTeamList } from './use-teams'

export function NeedOpponent({ what, title = YOURS, off, met = [], missing }: { what?: string; title?: string; off?: OffReason; met?: string[]; missing?: string }) {
  const team = useRouteTeam() ?? ''
  const search = usePageSearch()
  const navigate = useNavigate()
  const teams = useTeamList().options
  const ask = useTeamAsk((s) => s.ask)
  const mine = useMyTeam()
  const { verified } = useYourTeamOff()
  const remembered = verified ? teams.find((t) => t.slug === mine && t.slug !== team && !off?.(t.slug))?.slug : undefined
  const fill = useEffectEvent((vs: string) => navigate({ to: '.', search: { ...search, vs }, replace: true }))
  // the team remembered on this device fills in by itself; the header's Change still picks another
  useEffect(() => {
    if (remembered) fill(remembered)
  }, [remembered])
  const set = (vs: string) => {
    rememberMyTeam(vs)
    navigate({ to: '.', search: { ...search, vs } })
    // this panel disappears with the pick; keep keyboard focus on the page instead of dropping it
    const main = document.querySelector<HTMLElement>('main')
    if (main) {
      main.tabIndex = -1
      main.focus({ preventScroll: true })
    }
  }
  const scouted = teams.find((t) => t.slug === team)
  const rank = (t: TeamOption) => 2 * Number(met.includes(t.slug)) + Number(t.group === scouted?.group)
  const shown = teams.filter((t) => t.slug !== team).map((t) => ({ ...t, off: off?.(t.slug) })).sort((a, b) => rank(b) - rank(a))
  return (
    <section aria-label="Pick your team" className={what ? 'mt-8' : undefined}>
      {what && (
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="max-w-[65ch]">
            <h2 className="text-section font-semibold">Pick your team</h2>
            <p className="mt-1 text-muted-foreground">{what}</p>
          </div>
          {title && (
            <button
              type="button"
              onClick={() => ask({ title, current: search.vs, exclude: team, off, onPick: set })}
              className="rounded-md bg-primary px-4 py-2 font-medium text-primary-foreground hover:opacity-90 focus-visible:outline-2 focus-visible:outline-ring"
            >
              {title}
            </button>
          )}
        </div>
      )}
      <TeamList teams={shown} onPick={set} />
      {missing && (
        <p className="mt-4 text-muted-foreground">
          {missing}{' '}
          <button type="button" onClick={() => rememberMyTeam(NOT_IN_DATA)} className="font-medium text-accent-text underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-ring">
            My team is not in the data
          </button>
        </p>
      )}
    </section>
  )
}
