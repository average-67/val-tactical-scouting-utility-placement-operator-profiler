import { useNavigate, useSearch } from '@tanstack/react-router'
import { useFilterValues, useMaps, useOverview, useTeams } from '@/api/generated'
import { csv, mapTitle } from '@/lib/format'
import { abilityTitle } from '@/lib/layer'
import { windowLabel } from '@/lib/window'
import { AbilityIcon, WeaponImage } from './dash'
import { AgentIcon } from './agent-icon'
import { MIN_HELD, useWeaponRounds, WEAPONS } from './pickers'
import { type Choice, type Field, FilterPanel, type WindowChoice } from './filter-panel'

export type FilterKey = 'map' | 'opponent' | 'against' | 'side' | 'player' | 'agent' | 'ability' | 'weapon'

const title = (a: string) => a.replace(/^./, (c) => c.toUpperCase())

/**
 * The filter panel of a page. `map`, `opponent` and the window go to the API; `side`, `player`, `agent`, `ability` narrow the rows the page already has
 * (marked "this page"). `abilities` are the ability options of that page, with their counts; `required` keys have no "all" choice.
 */
export function PageFilters({ keys, abilities, required = [], labels = {}, games }: { keys: FilterKey[]; abilities?: Choice[]; required?: FilterKey[]; labels?: Partial<Record<FilterKey, string>>; games?: number }) {
  const search = useSearch({ from: '__root__' })
  const navigate = useNavigate()
  const maps = useMaps()
  const wantsMap = keys.includes('map')
  const filtersAll = useFilterValues(search.team)
  const meta = filtersAll.data?.status === 200 ? filtersAll.data.data.meta?.value : undefined
  // the map list counts the window the page shows, not the endpoint's own default
  const overview = useOverview(search.team, { window: search.window ?? meta }, { query: { enabled: wantsMap && (!!search.window || !!meta) } })
  const teams = useTeams()
  const all = useFilterValues(search.team)
  const onMap = useFilterValues(search.team, { map: search.map })
  const f = all.data?.status === 200 ? all.data.data : undefined
  const inWindow = useFilterValues(search.team, { window: search.window }, { query: { enabled: keys.includes('against') } })
  const listed = inWindow.data?.status === 200 ? inWindow.data.data.opponents : undefined
  const sliced = listed ? new Set(listed) : undefined
  const rounds = useWeaponRounds(search.team, { window: search.window, map: search.map, opponent: search.against }, keys.includes('weapon'))
  const values = onMap.data?.status === 200 ? onMap.data.data.values : []
  const played = new Map(overview.data?.status === 200 ? overview.data.data.maps.map((m) => [m.map, m.maps.n]) : [])
  const mapList = maps.data?.status === 200 ? maps.data.data : []
  const map = search.map ?? (required.includes('map') ? [...played.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] : undefined)
  const defaultWindow = f?.meta?.value ?? 'all'
  const current = search.window ?? defaultWindow
  const isLast = current.startsWith('last-')
  const onThisMap = new Map((search.map && onMap.data?.status === 200 ? onMap.data.data.windows : f?.windows ?? []).map((w) => [w.value, w.games]))
  const windows: WindowChoice[] = (f?.windows ?? []).map((w) => ({
    value: w.value,
    label: windowLabel(w.value),
    count: search.map ? (onThisMap.get(w.value) ?? 0) : w.games,
    off: search.map && !onThisMap.get(w.value) ? `No games for this team on ${mapTitle(search.map)} in ${windowLabel(w.value)}` : undefined,
    kind: w.kind,
    also: 'also' in w ? w.also : undefined,
  }))
  const patches = (f?.patches ?? []).map((x) => ({ value: x.patch, label: x.patch, count: x.games, scopes: [...(x.seasons ?? []), ...(x.events ?? [])] }))
  const hidden = Object.fromEntries((f?.unavailable ?? []).map((w) => [w.value, w.games]))
  const of = (kind: string): Choice[] => values.filter((x) => x.kind === kind).map((x) => ({ value: x.value, label: title(x.value), count: x.games, icon: kind === 'agent' ? <AgentIcon name={x.value} size={18} /> : undefined }))
  const set = (patch: Record<string, string | undefined>) => navigate({ to: '.', search: { ...search, ...patch } })
  const multi = (key: 'player' | 'agent', label: string, any: string): Field => ({ key, label, any, multi: true, page: true, choices: of(key), values: csv(search[key]), onChange: (v) => set({ [key]: v.join(',') || undefined }) })
  const out: Record<FilterKey, Field> = {
    map: {
      key: 'map',
      label: 'Map',
      any: 'All maps',
      required: required.includes('map'),
      values: map ? [map] : [],
      choices: [...mapList]
        .sort((a, b) => (played.get(b) ?? 0) - (played.get(a) ?? 0))
        .map((m) => ({ value: m, label: mapTitle(m), count: played.get(m) ?? 0, off: played.get(m) ? undefined : `No games for this team on ${mapTitle(m)} in ${windowLabel(current)}` })),
      onChange: (v) => set({ map: v[0] }),
    },
    opponent: {
      key: 'opponent',
      label: labels.opponent ?? 'Opponent',
      any: required.includes('opponent') ? 'Choose a team' : 'Any team',
      required: required.includes('opponent'),
      values: search.opponent ? [search.opponent] : [],
      choices: (teams.data?.status === 200 ? teams.data.data : []).filter((t) => t.slug !== search.team).map((t) => ({ value: t.slug, label: t.name, off: isLast ? 'Not with Last N maps: pick a season, event or patch range first' : undefined })),
      onChange: (v) => set({ opponent: v[0] }),
    },
    // the Operator and Utility pages' own opponent: separate from Head to head's, so a matchup picked there does not quietly cut these pages
    against: {
      key: 'against',
      label: 'Against',
      any: 'Any team',
      values: search.against ? [search.against] : [],
      choices: (teams.data?.status === 200 ? teams.data.data : [])
        .filter((t) => t.slug !== search.team)
        .map((t) => ({ value: t.slug, label: t.name, off: isLast ? 'Not with Last N maps: pick a season, event or patch range first' : sliced && !sliced.has(t.slug) ? `Too few maps against ${t.name} in this window` : undefined }))
        .sort((a, b) => Number(!!a.off) - Number(!!b.off)),
      onChange: (v) => set({ against: v[0] }),
    },
    weapon: {
      key: 'weapon',
      label: 'Weapon',
      any: 'Operator',
      segmented: true,
      required: true,
      values: [search.weapon ?? 'operator'],
      choices: WEAPONS.map((w) => ({
        value: w,
        label: title(w),
        icon: <span aria-hidden className="inline-flex"><WeaponImage weapon={w} width={52} /></span>,
        off: rounds[w] && rounds[w].held < MIN_HELD ? `Too few ${title(w)} rounds for ${teams.data?.status === 200 ? (teams.data.data.find((t) => t.slug === search.team)?.name ?? search.team) : search.team} in this window` : undefined,
      })),
      onChange: (v) => set({ weapon: v[0] === 'operator' ? undefined : v[0] }),
    },
    side: { key: 'side', label: 'Side', any: 'Both', segmented: true, page: true, values: search.side ? [search.side] : [], choices: [{ value: 'attacker', label: 'Attack' }, { value: 'defender', label: 'Defence' }], onChange: (v) => set({ side: v[0] }) },
    player: multi('player', 'Player', 'All players'),
    agent: multi('agent', 'Agent', 'All agents'),
    ability: {
      key: 'ability',
      label: 'Ability',
      any: 'All abilities',
      page: true,
      values: search.ability ? [search.ability] : [],
      choices: (abilities ?? []).map((o) => ({ ...o, label: o.label || abilityTitle(o.value), icon: <AbilityIcon ability={o.value} size={16} /> })),
      onChange: (v) => set({ ability: v[0] }),
    },
  }
  const fields = keys.map((k) => out[k])
  const winCount = windows.find((w) => w.value === current || w.also?.includes(current))?.count
  return (
    <FilterPanel
      windows={windows}
      patches={patches}
      hidden={hidden}
      labelOf={(v) => windowLabel(v)}
      lastOff={(search.opponent && keys.includes('opponent')) || (search.against && keys.includes('against')) ? 'Not with an opponent: clear the opponent first' : undefined}
      window={current}
      defaultWindow={defaultWindow}
      onWindow={(w) => set({ window: w === defaultWindow ? undefined : w })}
      fields={fields}
      total={games ?? (search.opponent || !f ? undefined : winCount)}
      unit="maps"
      onClear={() => navigate({ to: '.', search: { team: search.team } })}
    />
  )
}
