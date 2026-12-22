import type { MapRecord } from '@/api/generated'
import { useFilterValues, useOverview } from '@/api/generated'
import { usePageSearch, useRouteTeam } from '@/hooks/use-teams'
import { mapWithMost } from '@/lib/stats/totals'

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
  // only the opponents with stored answers: never a reason to refuse a team
  const maps = new Map(d?.opponents.map((o) => [o.value, o.games]))
  return { ready: !!f.data, verified: f.data?.status === 200, window, maps }
}

const playedOf = (maps: MapRecord[]) =>
  new Map<string, number | null>(maps.map((m) => [m.map, m.maps.total] as const))

export const topMap = (played: Map<string, number | null>) =>
  mapWithMost(
    [...played].map(([map, n]) => ({ map, n: n ?? 0 })).sort((a, b) => a.map.localeCompare(b.map)),
    (m) => m.n,
  )

export const topOverviewMap = (maps: MapRecord[]) => {
  const detailed = new Map<string, number | null>(maps.map((m) => [m.map, m.detail] as const))
  return topMap([...detailed.values()].some(Boolean) ? detailed : playedOf(maps))
}

export function rankPageMaps(
  against: string | undefined,
  met: { by_map: { value: string; games: number }[] } | undefined,
  maps: MapRecord[] | undefined,
) {
  const played = new Map<string, number | null>(
    met ? met.by_map.map((m) => [m.value, m.games]) : !against && maps ? [...playedOf(maps)] : [],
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
  return { window, map: search.map ?? (ready ? top : undefined), played, met, ready }
}
