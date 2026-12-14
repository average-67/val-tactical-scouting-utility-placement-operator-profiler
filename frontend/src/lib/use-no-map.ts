import { useFilterValues, useOverview } from '@/api/generated'

type NoMap = { what: string; why: string }

const codeOf = (data: unknown) => (data as { code?: string } | undefined)?.code

export function useNoMap(page: string, team: string, window: string | undefined, against: string | undefined, map: string | undefined): NoMap | undefined {
  const off = !!map || !window
  const overview = useOverview(team, { window }, { query: { enabled: !off && !against } })
  const filters = useFilterValues(team, { window }, { query: { enabled: !off && !!against } })
  const q = against ? filters : overview
  if (off || q.data === undefined) return undefined
  const what = `${page} needs a map`
  if (q.data.status === 200) {
    if (against) {
      const met = (q.data.data as { opponent_maps?: { team: string; by_map: unknown[] }[] }).opponent_maps?.find((o) => o.team === against)
      if (met?.by_map.length) return undefined
      return { what, why: met ? 'Maps with this opponent: 0/0 in this window. Remove the opponent or try a wider window.' : 'No map is shared with this opponent in this window. Remove the opponent or try a wider window.' }
    }
    return (q.data.data as { maps: unknown[] }).maps.length ? undefined : { what, why: 'Maps: none in this window. Try a wider window.' }
  }
  const code = codeOf(q.data.data)
  if (code === 'no_games_in_window') return { what, why: 'No games for this filter. Try a wider window.' }
  if (code === 'below_privacy_floor') return { what, why: 'Too few games to show. Try a wider window.' }
  return { what, why: 'The team overview returned no map. Choose a map in the filters, or reload.' }
}
