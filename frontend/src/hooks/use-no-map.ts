import { useFilterValues, useOverview } from '@/api/generated'
import { errorOf, ok } from '@/lib/query/api'

type NoMap = { what: string; why: string }

export function useNoMap(
  page: string,
  team: string,
  window: string | undefined,
  against: string | undefined,
  map: string | undefined,
): NoMap | undefined {
  const off = !!map
  const overview = useOverview(team, { window }, { query: { enabled: !off && !against } })
  const filters = useFilterValues(team, { window }, { query: { enabled: !off && !!against } })
  const res = against ? filters.data : overview.data
  if (off || res === undefined) return undefined
  const what = `${page} needs a map`
  if (res.status === 200) {
    if (against) {
      const met = ok(filters.data)?.opponent_maps?.find((o) => o.team === against)
      if (met?.by_map.length) return undefined
      return {
        what,
        why: met
          ? 'None of their maps against this opponent can be shown in this window. Remove the opponent or try a wider window.'
          : 'Nothing to show against this opponent in this window. Remove the opponent or try a wider window.',
      }
    }
    return ok(overview.data)?.maps.length
      ? undefined
      : { what, why: 'No maps in this window. Try a wider window.' }
  }
  const code = errorOf(res)?.code
  if (code === 'no_games_in_window')
    return { what, why: 'No games for this filter. Try a wider window.' }
  if (code === 'below_privacy_floor')
    return { what, why: 'Too few games to show. Try a wider window.' }
  return {
    what,
    why: 'We could not find a map for this team. Choose one in the filters, or reload.',
  }
}
