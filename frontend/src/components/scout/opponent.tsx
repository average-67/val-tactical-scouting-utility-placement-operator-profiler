import { useNavigate, useSearch } from '@tanstack/react-router'
import { useTeams } from '@/api/generated'

export function useTeamNames() {
  const teams = useTeams()
  const list = teams.data?.status === 200 ? teams.data.data : []
  return { list, name: (slug: string) => list.find((t) => t.slug === slug)?.name ?? slug }
}

/** "Against" picker: writes the `opponent` search param. */
export function OpponentSelect() {
  const search = useSearch({ from: '__root__' })
  const navigate = useNavigate()
  const { list } = useTeamNames()
  return (
    <label className="flex items-center gap-2 text-label text-muted-foreground">
      Against
      <select
        className="rounded-md border border-input bg-background px-2 py-1 text-foreground"
        value={search.opponent ?? ''}
        onChange={(e) => navigate({ to: '.', search: { ...search, opponent: e.target.value || undefined } })}
      >
        <option value="">Choose a team</option>
        {list
          .filter((t) => t.slug !== search.team)
          .map((t) => (
            <option key={t.slug} value={t.slug}>
              {t.name}
            </option>
          ))}
      </select>
    </label>
  )
}
