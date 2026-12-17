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
  const missing = !search.vs && mine === NOT_IN_DATA
  return {
    missing,
    title: search.vs
      ? `${name(team)} vs ${name(search.vs)}`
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

export function OpponentField({
  off,
  allowed,
  label = 'Your team',
  any = 'Choose a team',
}: {
  off?: OffReason
  allowed?: (slug: string) => boolean
  label?: string
  any?: string
}) {
  const team = useRouteTeam() ?? ''
  const search = usePageSearch()
  const navigate = useNavigate()
  const teams = useTeamList().options
  const set = (vs?: string) => {
    rememberMyTeam(vs ?? '')
    navigate({ to: '.', search: { ...search, vs } })
  }
  const choices = teams.filter(
    (t) => t.slug !== team && (t.slug === search.vs || (allowed?.(t.slug) ?? true)),
  )
  if (allowed && !choices.length) return null
  return (
    <div className="flex items-center gap-2">
      <Control
        f={{
          key: 'vs',
          label,
          any,
          required: true,
          values: search.vs ? [search.vs] : [],
          choices: choices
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
          aria-label={`Clear ${label.toLowerCase()}`}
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
