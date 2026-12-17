import { useNavigate } from '@tanstack/react-router'
import { X } from 'lucide-react'
import type { OffReason } from '@/hooks/page-scope'
import { NOT_IN_DATA, rememberMyTeam, useMyTeam } from '@/lib/teams/my-team'
import { Control } from '@/components/filters/filter-panel'
import { TeamLogo } from './team-badge'
import { usePageSearch, useRouteTeam, useTeamList } from '@/hooks/use-teams'

export function useVersus() {
  const team = useRouteTeam() ?? ''
  const search = usePageSearch()
  const { name } = useTeamList()
  const mine = useMyTeam()
  const solo = !search.vs && !!search.solo
  const missing = !search.vs && !solo && mine === NOT_IN_DATA
  return {
    missing,
    solo,
    title: search.vs
      ? `${name(team)} vs ${name(search.vs)}`
      : solo
        ? name(team)
        : missing
          ? `${name(team)} vs your team`
          : undefined,
  }
}

export function NotInData({ what }: { what: string }) {
  return (
    <p role="status" className="no-print mt-4 text-muted-foreground">
      Your team is not in the data, so {what}{' '}
      <button
        type="button"
        onClick={() => rememberMyTeam('')}
        className="font-medium text-accent-text underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
      >
        Pick your team
      </button>
    </p>
  )
}

export function AloneButton() {
  const search = usePageSearch()
  const navigate = useNavigate()
  return (
    <button
      type="button"
      onClick={() => navigate({ to: '.', search: { ...search, vs: undefined, solo: true } })}
      className="no-print min-h-11 font-medium text-accent-text underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
    >
      Report for this team alone
    </button>
  )
}

export function OpponentField({ off }: { off?: OffReason }) {
  const team = useRouteTeam() ?? ''
  const search = usePageSearch()
  const navigate = useNavigate()
  const teams = useTeamList().options
  const set = (vs?: string) => {
    rememberMyTeam(vs ?? '')
    navigate({ to: '.', search: { ...search, vs, solo: undefined } })
  }
  return (
    <div className="flex items-center gap-2">
      <Control
        f={{
          key: 'vs',
          label: 'Your team',
          any: 'Choose a team',
          required: true,
          values: search.vs ? [search.vs] : [],
          choices: teams
            .filter((t) => t.slug !== team)
            .map((t) => ({
              value: t.slug,
              label: t.name,
              off: off?.(t.slug),
              icon: (
                <span className="flex size-5 shrink-0 items-center">
                  <TeamLogo slug={t.slug} className="size-5" />
                </span>
              ),
            }))
            .sort((a, b) => Number(!!a.off) - Number(!!b.off)),
          onChange: (v) => set(v[0]),
        }}
      />
      {search.vs && (
        <button
          type="button"
          aria-label="Clear your team"
          onClick={() => set(undefined)}
          className="grid size-6 place-items-center rounded-md hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
        >
          <X aria-hidden className="size-3.5" />
        </button>
      )}
    </div>
  )
}
