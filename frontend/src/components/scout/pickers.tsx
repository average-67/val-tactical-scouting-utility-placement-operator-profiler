import { useNavigate, useSearch } from '@tanstack/react-router'
import { useMaps, useOverview, useTeams } from '@/api/generated'
import { mapTitle } from '@/lib/format'

export function useTeamNames() {
  const teams = useTeams()
  const list = teams.data?.status === 200 ? teams.data.data : []
  return { list, name: (slug: string) => list.find((t) => t.slug === slug)?.name ?? slug }
}

/** "Against" picker: writes the `opponent` search param. */
export function OpponentSelect({ label = 'Against' }: { label?: string }) {
  const search = useSearch({ from: '__root__' })
  const navigate = useNavigate()
  const { list } = useTeamNames()
  return (
    <label className="flex items-center gap-2 text-label text-muted-foreground">
      {label}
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

/** Map picker: writes the `map` search param; `required` drops the all-maps choice. */
export function MapSelect({ required, fallback }: { required?: boolean; fallback?: string }) {
  const search = useSearch({ from: '__root__' })
  const navigate = useNavigate()
  const maps = useMaps()
  const list = maps.data?.status === 200 ? maps.data.data : []
  return (
    <label className="flex items-center gap-2 text-label text-muted-foreground">
      Map
      <select
        className="rounded-md border border-input bg-background px-2 py-1 text-foreground"
        value={search.map ?? fallback ?? ''}
        onChange={(e) => navigate({ to: '.', search: { ...search, map: e.target.value || undefined } })}
      >
        {!required && <option value="">All maps</option>}
        {required && !search.map && !fallback && <option value="">Choose a map</option>}
        {list.map((m) => (
          <option key={m} value={m}>
            {mapTitle(m)}
          </option>
        ))}
      </select>
    </label>
  )
}

/** The `map` search param, else the team's most played map in the window. */
export function useMapOrDefault(team: string, window: string | undefined, map: string | undefined) {
  const overview = useOverview(team, { window })
  return map ?? (overview.data?.status === 200 ? overview.data.data.maps[0]?.map : undefined)
}
