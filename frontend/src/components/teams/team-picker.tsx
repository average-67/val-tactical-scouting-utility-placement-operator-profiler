import { useNavigate } from '@tanstack/react-router'
import { X } from 'lucide-react'
import type { OffReason } from '@/hooks/page-scope'
import { NOT_IN_DATA, rememberMyTeam, useMyTeam } from '@/lib/teams/my-team'
import { Control } from '@/components/filters/filter-panel'
import { TeamLogo } from './team-badge'
import { usePageSearch, useRouteTeam, useTeamList } from '@/hooks/use-teams'
import { Button } from '@/components/ui/button'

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
      <Button
        onClick={() => rememberMyTeam('')}
        variant="link"
        className="font-medium underline-offset-2"
      >
        Pick your team
      </Button>
    </p>
  )
}

export function AloneButton() {
  const search = usePageSearch()
  const navigate = useNavigate()
  return (
    <Button
      onClick={() => navigate({ to: '.', search: { ...search, vs: undefined, solo: true } })}
      variant="link"
      className="no-print min-h-11 font-medium underline-offset-2"
    >
      Report for this team alone
    </Button>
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
        <Button
          aria-label="Clear your team"
          onClick={() => set(undefined)}
          variant="ghost"
          className="grid size-6 place-items-center"
        >
          <X aria-hidden className="size-3.5" />
        </Button>
      )}
    </div>
  )
}
