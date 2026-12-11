import { useNavigate, useSearch } from '@tanstack/react-router'
import { useFilterValues, useMaps, useOverview, useTeams } from '@/api/generated'
import { abilityTitle } from '@/lib/layer'
import { mapTitle } from '@/lib/format'
import { FilterBar } from './filter-bar'
import type { FilterGroup, FilterOption } from './filter-bar'

export type FilterKey = 'map' | 'opponent' | 'side' | 'player' | 'agent' | 'ability'

const title = (a: string) => a.replace(/^./, (c) => c.toUpperCase())

/**
 * The filter bar of a page. `map`, `opponent` go to the API; `side`, `player`, `agent`, `ability` narrow the rows the page already has
 * ("Filtered on this page"). `abilities` are the ability options of that page, with their counts.
 */
export function PageFilters({ keys, abilities }: { keys: FilterKey[]; abilities?: FilterOption[] }) {
  const search = useSearch({ from: '__root__' })
  const navigate = useNavigate()
  const maps = useMaps()
  const overview = useOverview(search.team, { window: search.window }, { query: { enabled: keys.includes('map') } })
  const teams = useTeams()
  const values = useFilterValues(search.team, { map: search.map })
  const v = values.data?.status === 200 ? values.data.data.values : []
  const played = new Map(overview.data?.status === 200 ? overview.data.data.maps.map((m) => [m.map, m.maps.n]) : [])
  const mapList = maps.data?.status === 200 ? maps.data.data : []
  const of = (kind: string): FilterOption[] => v.filter((x) => x.kind === kind).map((x) => ({ value: x.value, label: title(x.value), count: x.games }))
  const all: Record<FilterKey, FilterGroup> = {
    map: {
      key: 'map',
      label: 'Map',
      value: search.map,
      all: 'All maps',
      options: [...mapList].sort((a, b) => (played.get(b) ?? 0) - (played.get(a) ?? 0)).map((m) => ({ value: m, label: mapTitle(m), count: played.get(m) ?? 0 })),
    },
    opponent: {
      key: 'opponent',
      label: 'Against',
      value: search.opponent,
      all: 'Any team',
      options: (teams.data?.status === 200 ? teams.data.data : []).filter((t) => t.slug !== search.team).map((t) => ({ value: t.slug, label: t.name, count: t.games })),
    },
    side: { key: 'side', label: 'Side', value: search.side, client: true, options: [{ value: 'attacker', label: 'Attack' }, { value: 'defender', label: 'Defence' }] },
    player: { key: 'player', label: 'Player', value: search.player, client: true, all: 'All players', options: of('player') },
    agent: { key: 'agent', label: 'Agent', value: search.agent, client: true, all: 'All agents', options: of('agent') },
    ability: {
      key: 'ability',
      label: 'Ability',
      value: search.ability,
      client: true,
      all: 'All abilities',
      options: (abilities ?? []).map((o) => ({ ...o, label: o.label || abilityTitle(o.value) })),
    },
  }
  return (
    <FilterBar
      groups={keys.map((k) => all[k])}
      onChange={(key, value) => navigate({ to: '.', search: { ...search, [key]: value } })}
    />
  )
}
