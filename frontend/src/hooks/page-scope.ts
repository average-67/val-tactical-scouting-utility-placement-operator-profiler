import type { MapRecord } from '@/api/generated'
import { useFilterValues, useOverview } from '@/api/generated'
import { usePageSearch, useRouteTeam } from '@/hooks/use-teams'

function usePageWindow() {
  const team = useRouteTeam()
  const search = usePageSearch()
  const base = useFilterValues(team ?? '', undefined, {
    query: { enabled: !!team },
  })
  return search.window ?? (base.data?.status === 200 ? base.data.data.window.key : undefined)
}

export function useOpponentMaps() {
  const team = useRouteTeam()
  const window = usePageWindow()
  const f = useFilterValues(team ?? '', { window }, { query: { enabled: !!team } })
  const d = f.data?.status === 200 ? f.data.data : undefined
  // /filters lists only the opponents with stored answers: a count here, never a reason to refuse a team.
  const maps = new Map(d?.opponents.map((o) => [o.value, o.maps]))
  return { ready: !!f.data, verified: f.data?.status === 200, window, maps }
}

const playedOf = (maps: MapRecord[]) =>
  new Map<string, number | null>(maps.map((m) => [m.map, m.maps.total] as const))

// The map with the most maps played; a tie goes to the first name.
export const topMap = (played: Map<string, number | null>) =>
  [...played.entries()].sort(
    (a, b) => (b[1] ?? 0) - (a[1] ?? 0) || a[0].localeCompare(b[0]),
  )[0]?.[0]

// The default map prefers maps with round detail (GRID), which the map pages draw; a team with
// none falls back to the maps played.
export const topOverviewMap = (maps: MapRecord[]) => {
  const detailed = new Map<string, number | null>(maps.map((m) => [m.map, m.detail] as const))
  return topMap([...detailed.values()].some(Boolean) ? detailed : playedOf(maps))
}

export function rankPageMaps(
  against: string | undefined,
  met: { by_map: { value: string; maps: number }[] } | undefined,
  maps: MapRecord[] | undefined,
) {
  const played = new Map<string, number | null>(
    met ? met.by_map.map((m) => [m.value, m.maps]) : !against && maps ? [...playedOf(maps)] : [],
  )
  return { played, top: met || !maps ? topMap(played) : topOverviewMap(maps) }
}

export function usePageMap(against?: string, enabled = true, startWindow?: string) {
  const team = useRouteTeam() ?? ''
  const search = usePageSearch()
  const window = search.window ?? startWindow
  const f = useFilterValues(
    team,
    { window },
    { query: { enabled: enabled && !!team && !!against } },
  )
  const overview = useOverview(
    team,
    { window },
    { query: { enabled: enabled && !!team && !against } },
  )
  const met =
    against && f.data?.status === 200
      ? f.data.data.opponents?.find((o) => o.value === against)
      : undefined
  const { played, top } = rankPageMaps(
    against,
    met,
    overview.data?.status === 200 ? overview.data.data.maps : undefined,
  )
  const ready = against ? f.data !== undefined : overview.data !== undefined
  return { window, map: search.map ?? (ready ? top : undefined), played, met }
}
