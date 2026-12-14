import type { MapRecord } from '@/api/generated'
import { useFilterValues, useOverview } from '@/api/generated'
import { windowLabel } from '@/lib/window'
import { usePageSearch, useRouteTeam } from '@/components/scout/use-teams'

export type OffReason = (slug: string) => string | undefined

/** The window a page reads when the URL names none: the team's meta window (Start reads all maps on its own). Sent to the API as is, so the chip and the request agree. */
export function usePageWindow() {
  const team = useRouteTeam()
  const search = usePageSearch()
  const base = useFilterValues(team ?? '', undefined, { query: { enabled: !!team } })
  return search.window ?? (base.data?.status === 200 ? base.data.data.meta?.value : undefined)
}

/** Two window names for the same maps: equal, or listed together under one window (`also`). */
export const sameCut = (f: { windows?: { value: string; also?: string[] }[] } | undefined, a?: string, b?: string) => {
  if (!a || !b) return false
  return a === b || !!f?.windows?.some((w) => [w.value, ...(w.also ?? [])].includes(a) && [w.value, ...(w.also ?? [])].includes(b))
}

export const LAST_N_OFF = 'Not with Last N maps: pick a season, event or patch range first'

/**
 * Why a team cannot be "your team" in the page's window: a Last N window, or no maps in the window (/filters `teams_with_maps`). `ready` is false
 * until the list is in, so nothing fills in or greys on a guess.
 */
export function useYourTeamOff() {
  const team = useRouteTeam()
  const window = usePageWindow()
  const last = !!window?.startsWith('last-')
  const f = useFilterValues(team ?? '', { window }, { query: { enabled: !last && !!team } })
  const d = f.data?.status === 200 ? f.data.data : undefined
  const maps = new Map(d?.teams_with_maps?.map((t) => [t.team, t.maps]))
  const off: OffReason = (slug) => (last ? LAST_N_OFF : d && !maps.has(slug) ? window ? `No maps in ${windowLabel(window)}` : 'No maps in this window' : undefined)
  return { off, ready: last || !!f.data, verified: last || f.data?.status === 200, window, maps }
}

/**
 * The map a map page shows: the `map` param, else the most played map in the page's window (against `against`, the maps met on). Both the
 * filter chip and the page's own requests read this one value, so the data, the chip and the request name the same map.
 * `played` counts per map: null when the floor hides the count (the map is still played, so it stays choosable).
 */
export const playedOf = (maps: MapRecord[]) => new Map<string, number | null>(maps.map((m) => [m.map, m.maps.hidden ? null : m.maps.n] as const))

export const roundsOf = (maps: MapRecord[]) => new Map(maps.map((m) => [m.map, m.rounds.n] as const))

export const topMap = (played: Map<string, number | null>, rounds: Map<string, number>) =>
  [...played.entries()].sort((a, b) => (rounds.get(b[0]) ?? b[1] ?? 0) - (rounds.get(a[0]) ?? a[1] ?? 0))[0]?.[0]

export const topOverviewMap = (maps: MapRecord[]) => topMap(playedOf(maps), roundsOf(maps))

export function rankPageMaps(against: string | undefined, met: { by_map: { map: string; maps: number | null }[] } | undefined, maps: MapRecord[] | undefined) {
  const played = new Map<string, number | null>(met ? met.by_map.map((m) => [m.map, m.maps]) : !against && maps ? [...playedOf(maps)] : [])
  // most played first; a map count the floor hides still has its rounds, so rank the window's maps by rounds
  const rounds = !against && maps ? roundsOf(maps) : new Map<string, number>()
  return { played, top: topMap(played, rounds) }
}

export function usePageMap(against?: string, enabled = true, startWindow?: string) {
  const team = useRouteTeam() ?? ''
  const search = usePageSearch()
  const window = search.window ?? startWindow
  const f = useFilterValues(team, { window }, { query: { enabled: enabled && !!team && !!against } })
  const overview = useOverview(team, { window }, { query: { enabled: enabled && !!team && !against } })
  const met = against && f.data?.status === 200 ? f.data.data.opponent_maps?.find((o) => o.team === against) : undefined
  const { played, top } = rankPageMaps(against, met, overview.data?.status === 200 ? overview.data.data.maps : undefined)
  const ready = against ? f.data !== undefined : overview.data !== undefined
  return { window, map: search.map ?? (ready ? top : undefined), played, met }
}
