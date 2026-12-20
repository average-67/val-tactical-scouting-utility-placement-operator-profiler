import { useNavigate } from '@tanstack/react-router'
import { X } from 'lucide-react'
import { NOT_IN_DATA, rememberMyTeam, useMyTeam } from '@/lib/teams/my-team'
import { Control } from '@/components/filters/filter-panel'
import { usePageSearch, useRouteTeam, useTeamList } from '@/hooks/use-teams'
import { cloud9First } from '@/lib/teams/team-option'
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
      ? `${name(team)} (opponent) vs ${name(search.vs)} (your team)`
      : missing
        ? `${name(team)} (opponent) vs your team`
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

type OpponentFieldProps = {
  allowed?: (slug: string) => boolean
  label?: string
  any?: string
}

export function OpponentField({
  allowed,
  label = 'Other team',
  any = 'Choose a team',
}: OpponentFieldProps) {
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
          choices: cloud9First(choices).map((t) => ({ value: t.slug, label: t.name })),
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
