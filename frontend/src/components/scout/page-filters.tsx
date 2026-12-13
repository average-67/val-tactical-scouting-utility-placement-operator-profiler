import { useNavigate, useSearch } from '@tanstack/react-router'
import { keepPreviousData } from '@tanstack/react-query'
import type { ScopeOut } from '@/api/generated'
import { useFilterValues, useMaps, useOverview, useTeams } from '@/api/generated'
import { csv, mapTitle } from '@/lib/format'
import { abilityTitle } from '@/lib/layer'
import { windowLabel } from '@/lib/window'
import { AbilityIcon, WeaponImage } from './dash'
import { AgentIcon } from './agent-icon'
import { MIN_HELD, useWeaponRounds, WEAPONS } from './pickers'
import { type Choice, type Field, FilterPanel, type WindowChoice } from './filter-panel'
import { type OffReason, rememberMyTeam } from './team-picker'

export type FilterKey = 'map' | 'opponent' | 'against' | 'side' | 'player' | 'agent' | 'ability' | 'weapon'

const title = (a: string) => a.replace(/^./, (c) => c.toUpperCase())

/** The window a page reads when the URL names none: the team's meta window (Start reads all maps on its own). Sent to the API as is, so the chip and the request agree. */
export function usePageWindow() {
  const search = useSearch({ from: '__root__' })
  const base = useFilterValues(search.team)
  return search.window ?? (base.data?.status === 200 ? (base.data.data.meta?.value ?? 'all') : base.data ? 'all' : undefined)
}

/** Two window names for the same maps: equal, or the same count in the team's window list. */
export const sameCut = (f: { windows?: { value: string; games: number }[] } | undefined, a?: string, b?: string) => {
  if (!a || !b) return false
  const games = (v: string) => f?.windows?.find((w) => w.value === v)?.games
  return a === b || (games(a) !== undefined && games(a) === games(b))
}

export const LAST_N_OFF = 'Not with Last N maps: pick a season, event or patch range first'

/**
 * Why a team cannot be "your team" in the page's window: a Last N window, or no maps in the window (/filters `teams_with_maps`). `ready` is false
 * until the list is in, so nothing fills in or greys on a guess.
 */
export function useYourTeamOff() {
  const search = useSearch({ from: '__root__' })
  const window = usePageWindow()
  const last = !!window?.startsWith('last-')
  const f = useFilterValues(search.team, { window }, { query: { enabled: !!window && !last } })
  const d = f.data?.status === 200 ? f.data.data : undefined
  const maps = new Map(d?.teams_with_maps?.map((t) => [t.team, t.maps]))
  const off: OffReason = (slug) => (last ? LAST_N_OFF : d && !maps.has(slug) ? `No maps in ${windowLabel(window!)}` : undefined)
  return { off, ready: last || !!f.data, window, maps }
}

/**
 * The map a map page shows: the `map` param, else the most played map in the page's window (against `against`, the maps met on). Both the
 * filter chip and the page's own requests read this one value, so the data, the chip and the request name the same map.
 * `played` counts per map: null when the floor hides the count (the map is still played, so it stays choosable).
 */
export function usePageMap(against?: string, enabled = true) {
  const search = useSearch({ from: '__root__' })
  const window = usePageWindow()
  const f = useFilterValues(search.team, { window }, { query: { enabled: enabled && !!window } })
  const overview = useOverview(search.team, { window }, { query: { enabled: enabled && !!window && !against } })
  const met = against && f.data?.status === 200 ? f.data.data.opponent_maps?.find((o) => o.team === against) : undefined
  const played = new Map<string, number | null>(
    met ? met.by_map.map((m) => [m.map, m.maps]) : !against && overview.data?.status === 200 ? overview.data.data.maps.map((m) => [m.map, m.maps.hidden ? null : m.maps.n] as const) : [],
  )
  const ready = against ? f.data !== undefined : overview.data !== undefined
  // most played first; a map count the floor hides still has its rounds, so rank the window's maps by rounds
  const rounds = new Map(!against && overview.data?.status === 200 ? overview.data.data.maps.map((m) => [m.map, m.rounds.n] as const) : [])
  const top = [...played.entries()].sort((a, b) => (rounds.get(b[0]) ?? b[1] ?? 0) - (rounds.get(a[0]) ?? a[1] ?? 0))[0]?.[0]
  return { window, map: search.map ?? (ready ? top : undefined), played, met }
}

/**
 * The filter panel of a page. `map`, `opponent` and the window go to the API; `side`, `player`, `agent`, `ability` narrow the rows the page already has
 * (marked "this page"). `abilities` are the ability options of that page, with their counts; `required` keys have no "all" choice.
 */
export function PageFilters({ keys, abilities, required = [], labels = {}, games, scope, defaultWindow: pageDefault, quick, yours }: { keys: FilterKey[]; abilities?: Choice[]; required?: FilterKey[]; labels?: Partial<Record<FilterKey, string>>; games?: number; scope?: ScopeOut; defaultWindow?: string; quick?: boolean; yours?: boolean }) {
  const { off: yourOff, maps: yourMaps } = useYourTeamOff()
  const search = useSearch({ from: '__root__' })
  const navigate = useNavigate()
  const maps = useMaps()
  const wantsMap = keys.includes('map')
  const teams = useTeams()
  // the lists count the window the page shows; with a map, the opponents and windows are those met on that map
  const all = useFilterValues(search.team, { window: search.window ?? pageDefault }, { query: { placeholderData: keepPreviousData } })
  const onMap = useFilterValues(search.team, { window: search.window ?? pageDefault, map: search.map }, { query: { enabled: !!search.map, placeholderData: keepPreviousData } })
  const page = usePageMap(keys.includes('against') ? search.against : undefined, wantsMap)
  const f = all.data?.status === 200 ? all.data.data : undefined
  const g = search.map && onMap.data?.status === 200 ? onMap.data.data : f
  // opponents for the cut (the maps they met on, when a map is picked); the maps list below reads the window's own
  const listed = new Map(g?.opponent_maps?.map((o) => [o.team, o]))
  const inWindow = new Map(f?.opponent_maps?.map((o) => [o.team, o]))
  const slices = all.data?.status === 200
  const rounds = useWeaponRounds(search.team, { window: search.window, map: search.map, opponent: search.against }, keys.includes('weapon'))
  const values = (search.map && onMap.data?.status === 200 ? onMap.data.data.values : f?.values) ?? []
  const against = search.against && keys.includes('against') ? inWindow.get(search.against) : undefined
  const name = (slug?: string) => (slug ? (teams.data?.status === 200 ? teams.data.data.find((t) => t.slug === slug)?.name : undefined) ?? slug : undefined)
  // maps played in the window (against an opponent, the maps met on); the default map is the page's own, the one its requests read
  const played = page.played
  const mapList = maps.data?.status === 200 ? maps.data.data : []
  const map = search.map ?? (required.includes('map') ? page.map : undefined)
  const defaultWindow = pageDefault ?? f?.meta?.value ?? 'all'
  const current = search.window ?? defaultWindow
  // the API may answer under another name for the same maps ("all" answered as Season 2025, 41 maps each): keep the name the coach chose, so the chip and the selection read as one cut
  const used = sameCut(f, scope?.window, current) ? current : (scope?.window ?? current)
  const isLast = current.startsWith('last-')
  const onThisMap = new Map((g?.windows ?? []).map((w) => [w.value, w.games]))
  const listedWindows = new Set((f?.windows ?? []).map((w) => w.value))
  const windows: WindowChoice[] = (f?.windows ?? []).map((w) => ({
    value: w.value,
    label: windowLabel(w.value),
    count: search.map ? (onThisMap.get(w.value) ?? 0) : w.games,
    off: search.map && !onThisMap.get(w.value) ? `No games for this team on ${mapTitle(search.map)} in ${windowLabel(w.value)}` : undefined,
    kind: w.kind,
    // an alias that is a window of its own keeps its own name: "all" reads All games, not Season 2025
    also: 'also' in w ? w.also?.filter((x) => !listedWindows.has(x)) : undefined,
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
        .map((m) => ({
          value: m,
          label: mapTitle(m),
          note: played.get(m) ? `${played.get(m)} maps` : undefined,
          off: played.has(m) && played.get(m) !== 0 ? undefined : against ? `No maps against ${name(search.against)} on ${mapTitle(m)} in ${windowLabel(used)}` : played.size > 0 ? `No maps on ${mapTitle(m)} in ${windowLabel(used)}` : undefined,
        })),
      onChange: (v) => set({ map: v[0] }),
    },
    opponent: {
      key: 'opponent',
      label: labels.opponent ?? 'Opponent',
      any: required.includes('opponent') ? 'Choose a team' : 'Any team',
      required: required.includes('opponent'),
      values: search.opponent ? [search.opponent] : [],
      // as your team (Head to head), a team needs its own maps in the window; the veto plan reads each team in its own window, so there only Last N greys
      choices: (teams.data?.status === 200 ? teams.data.data : [])
        .filter((t) => t.slug !== search.team)
        .map((t) => ({ value: t.slug, label: t.name, note: inWindow.get(t.slug)?.maps ? `met in ${inWindow.get(t.slug)?.maps} maps` : yours && yourMaps.get(t.slug) ? `${yourMaps.get(t.slug)} maps` : undefined, off: yours ? yourOff(t.slug) : isLast ? LAST_N_OFF : undefined }))
        .sort((a, b) => Number(!!a.off) - Number(!!b.off)),
      onChange: (v) => {
        if (v[0]) rememberMyTeam(v[0])
        set({ opponent: v[0] })
      },
    },
    // the Operator and Utility pages' own opponent: separate from Head to head's, so a matchup picked there does not quietly cut these pages
    against: {
      key: 'against',
      label: 'Against',
      any: 'Any team',
      values: search.against ? [search.against] : [],
      choices: (teams.data?.status === 200 ? teams.data.data : [])
        .filter((t) => t.slug !== search.team)
        .map((t) => ({
          value: t.slug,
          label: t.name,
          note: listed.get(t.slug)?.maps ? `${listed.get(t.slug)?.maps} maps` : undefined,
          off: isLast ? LAST_N_OFF : slices && !listed.has(t.slug) ? `Under 2 maps against ${t.name} on one map in ${windowLabel(used)}` : undefined,
        }))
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
        // a count shows only from MIN_HELD up, the same rule as the Operator page, so no chip shows a share the page would hide
        note: rounds[w] && !rounds[w].hidden && rounds[w].held >= MIN_HELD ? `${rounds[w].held}/${rounds[w].of} rounds` : undefined,
        off: rounds[w] && w !== (search.weapon ?? 'operator') && rounds[w].held < MIN_HELD ? `Held in too few rounds${search.against ? ` against ${name(search.against)}` : ''}${search.map ? ` on ${mapTitle(search.map)}` : ''}; ${MIN_HELD}+ needed` : undefined,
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
  // the window's own size; `scope.maps` counts the cut inside it (against an opponent, on a map)
  const winCount = (f?.windows ?? []).find((w) => w.value === used || (w as { also?: string[] }).also?.includes(used))?.games
  return (
    <FilterPanel
      windows={windows}
      patches={patches}
      hidden={hidden}
      labelOf={(v) => windowLabel(v)}
      quick={quick}
      lastOff={(search.opponent && keys.includes('opponent')) || (search.against && keys.includes('against')) ? 'Not with an opponent: clear the opponent first' : undefined}
      window={current}
      answer={scope && winCount !== undefined ? { value: used, games: winCount } : f && winCount !== undefined ? { value: used, games: winCount } : undefined}
      defaultWindow={defaultWindow}
      onWindow={(w) => set({ window: w === defaultWindow ? undefined : w })}
      fields={fields}
      total={games ?? scope?.maps}
      unit="maps"
      onClear={() => navigate({ to: '.', search: { team: search.team } })}
    />
  )
}
