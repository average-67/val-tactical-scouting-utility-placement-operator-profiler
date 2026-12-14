import { useNavigate } from '@tanstack/react-router'
import type { ScopeOut } from '@/api/generated'
import { useFilterValues, useMaps } from '@/api/generated'
import { ok } from '@/lib/api'
import { mapTitle, splitCsv, title } from '@/lib/format'
import { abilityTitle } from '@/lib/layer'
import { rememberMyTeam } from '@/lib/my-team'
import { LAST_N_OFF, sameCut, usePageMap, useYourTeamOff } from '@/lib/page-scope'
import { MIN_HELD, useWeaponRounds, WEAPONS } from '@/lib/weapons'
import { windowLabel } from '@/lib/window'
import { AgentIcon } from './agent-icon'
import { AbilityIcon, WeaponImage } from './dash'
import { type Choice, type Field, FilterPanel, type WindowChoice } from './filter-panel'
import { usePageSearch, useRouteTeam, useTeamList } from './use-teams'

export { LAST_N_OFF, sameCut, usePageMap, usePageWindow, useYourTeamOff } from '@/lib/page-scope'

export type FilterKey = 'map' | 'vs' | 'against' | 'side' | 'player' | 'agent' | 'ability' | 'weapon'

type FilterProps = { keys: FilterKey[]; abilities?: Choice[]; required?: FilterKey[]; labels?: Partial<Record<FilterKey, string>>; scope?: ScopeOut; extra?: Field[]; defaultWindow?: string; quick?: boolean; yours?: boolean }

export function PageFilters(props: FilterProps) {
  return <FilterPanel {...useFilterFields(props)} quick={props.quick} total={props.scope?.maps} unit="maps" />
}

type Search = ReturnType<typeof usePageSearch>
type Ctx = {
  search: Search
  team: string
  required: FilterKey[]
  labels: Partial<Record<FilterKey, string>>
  abilities?: Choice[]
  yours?: boolean
  set: (patch: Record<string, string | undefined>) => void
  name: (slug: string) => string
  teams: { slug: string; name: string }[]
  mapList: string[]
  map?: string
  played: Map<string, number | null>
  used: string
  isLast: boolean
  slices: boolean
  listed: Map<string, { maps?: number | null }>
  inWindow: Map<string, { maps?: number | null }>
  yourOff: (slug: string) => string | undefined
  yourMaps: Map<string, number | null>
  rounds: ReturnType<typeof useWeaponRounds>
  choicesOf: (kind: string) => Choice[]
}

const byOff = (a: Choice, b: Choice) => Number(!!a.off) - Number(!!b.off)

const multiField = (c: Ctx, key: 'player' | 'agent', label: string, any: string): Field => ({ key, label, any, multi: true, page: true, choices: c.choicesOf(key), values: splitCsv(c.search[key]), onChange: (v) => c.set({ [key]: v.join(',') || undefined }) })

const mapField = (c: Ctx, against: boolean): Field => ({
  key: 'map',
  label: 'Map',
  any: 'All maps',
  required: c.required.includes('map'),
  values: c.map ? [c.map] : [],
  choices: [...c.mapList]
    .sort((a, b) => (c.played.get(b) ?? 0) - (c.played.get(a) ?? 0))
    .map((m) => ({
      value: m,
      label: mapTitle(m),
      note: c.played.get(m) ? `${c.played.get(m)} maps` : undefined,
      off: c.played.has(m) && c.played.get(m) !== 0 ? undefined : against ? `No maps against ${c.name(c.search.against ?? '')} on ${mapTitle(m)} in ${windowLabel(c.used)}` : c.played.size > 0 ? `No maps on ${mapTitle(m)} in ${windowLabel(c.used)}` : undefined,
    })),
  onChange: (v) => c.set({ map: v[0] }),
})

const vsField = (c: Ctx): Field => ({
  key: 'vs',
  label: c.labels.vs ?? 'Opponent',
  any: c.required.includes('vs') ? 'Choose a team' : 'Any team',
  required: c.required.includes('vs'),
  values: c.search.vs ? [c.search.vs] : [],
  // as your team (Head to head), a team needs its own maps in the window; the veto plan reads each team in its own window, so there only Last N greys
  choices: c.teams
    .filter((t) => t.slug !== c.team)
    .map((t) => ({ value: t.slug, label: t.name, note: c.inWindow.get(t.slug)?.maps ? `met in ${c.inWindow.get(t.slug)?.maps} maps` : c.yours && c.yourMaps.get(t.slug) ? `${c.yourMaps.get(t.slug)} maps` : undefined, off: c.yours ? c.yourOff(t.slug) : c.isLast ? LAST_N_OFF : undefined }))
    .sort(byOff),
  onChange: (v) => {
    if (v[0]) rememberMyTeam(v[0])
    c.set({ vs: v[0] })
  },
})

// the Operator and Utility pages' own opponent: separate from Head to head's, so a matchup picked there does not quietly cut these pages
const againstField = (c: Ctx): Field => ({
  key: 'against',
  label: 'Against',
  any: 'Any team',
  values: c.search.against ? [c.search.against] : [],
  choices: c.teams
    .filter((t) => t.slug !== c.team)
    .map((t) => ({
      value: t.slug,
      label: t.name,
      note: c.listed.get(t.slug)?.maps ? `${c.listed.get(t.slug)?.maps} maps` : undefined,
      off: c.isLast ? LAST_N_OFF : c.slices && !c.listed.has(t.slug) ? `Under 2 maps against ${t.name} on one map in ${windowLabel(c.used)}` : undefined,
    }))
    .sort(byOff),
  onChange: (v) => c.set({ against: v[0] }),
})

const weaponField = (c: Ctx): Field => ({
  key: 'weapon',
  label: 'Weapon',
  any: 'Operator',
  segmented: true,
  required: true,
  values: [c.search.weapon ?? 'operator'],
  choices: WEAPONS.map((w) => ({
    value: w,
    label: title(w),
    icon: <span aria-hidden className="inline-flex"><WeaponImage weapon={w} width={52} /></span>,
    // a count shows only from MIN_HELD up, the same rule as the Operator page, so no chip shows a share the page would hide
    note: c.rounds[w] && !c.rounds[w].hidden && c.rounds[w].held >= MIN_HELD ? `${c.rounds[w].held}/${c.rounds[w].of} rounds` : undefined,
    off: c.rounds[w] && w !== (c.search.weapon ?? 'operator') && c.rounds[w].held < MIN_HELD ? `Held in too few rounds${c.search.against ? ` against ${c.name(c.search.against)}` : ''}${c.search.map ? ` on ${mapTitle(c.search.map)}` : ''}; ${MIN_HELD}+ needed` : undefined,
  })),
  onChange: (v) => c.set({ weapon: v[0] === 'operator' ? undefined : v[0] }),
})

const sideField = (c: Ctx): Field => ({ key: 'side', label: 'Side', any: 'Both', segmented: true, page: true, values: c.search.side ? [c.search.side] : [], choices: [{ value: 'attacker', label: 'Attack' }, { value: 'defender', label: 'Defence' }], onChange: (v) => c.set({ side: v[0] }) })

const abilityField = (c: Ctx): Field => ({
  key: 'ability',
  label: 'Ability',
  any: 'All abilities',
  page: true,
  values: c.search.ability ? [c.search.ability] : [],
  choices: (c.abilities ?? []).map((o) => ({ ...o, label: o.label || abilityTitle(o.value), icon: <AbilityIcon ability={o.value} size={16} /> })),
  onChange: (v) => c.set({ ability: v[0] }),
})

function useFilterFields({ keys, abilities, required = [], labels = {}, scope, extra = [], defaultWindow: pageDefault, yours }: FilterProps) {
  const { off: yourOff, maps: yourMaps } = useYourTeamOff()
  const team = useRouteTeam() ?? ''
  const search = usePageSearch()
  const navigate = useNavigate()
  const maps = useMaps()
  const wantsMap = keys.includes('map')
  const { list: teams, name } = useTeamList()
  const all = useFilterValues(team, { window: search.window ?? pageDefault }, { query: { enabled: !!team } })
  const onMap = useFilterValues(team, { window: search.window ?? pageDefault, map: search.map }, { query: { enabled: !!team && !!search.map } })
  const page = usePageMap(keys.includes('against') ? search.against : undefined, wantsMap)
  const f = ok(all.data)
  const g = (search.map ? ok(onMap.data) : undefined) ?? f
  const listed = new Map(g?.opponent_maps?.map((o) => [o.team, o]))
  const inWindow = new Map(f?.opponent_maps?.map((o) => [o.team, o]))
  const rounds = useWeaponRounds(team, { window: search.window, map: search.map, opponent: search.against }, keys.includes('weapon'))
  const values = ((search.map ? ok(onMap.data) : undefined)?.values ?? f?.values) ?? []
  const map = search.map ?? (required.includes('map') ? page.map : undefined)
  const defaultWindow = pageDefault ?? f?.meta?.value ?? scope?.window
  const current = search.window ?? defaultWindow ?? ''
  // the API may answer under another name for the same maps ("all" answered as Season 2025, 41 maps each): keep the name the coach chose, so the chip and the selection read as one cut
  const used = sameCut(f, scope?.window, current) ? current : (scope?.window ?? current)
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
  const set = (patch: Record<string, string | undefined>) => navigate({ to: '.', search: { ...search, ...patch } })
  const ctx: Ctx = {
    search,
    team,
    required,
    labels,
    abilities,
    yours,
    set,
    name,
    teams,
    mapList: ok(maps.data) ?? [],
    map,
    played: page.played,
    used,
    isLast: current.startsWith('last-'),
    slices: all.data?.status === 200,
    listed,
    inWindow,
    yourOff,
    yourMaps,
    rounds,
    choicesOf: (kind) => values.filter((x) => x.kind === kind).map((x) => ({ value: x.value, label: title(x.value), count: x.games, icon: kind === 'agent' ? <AgentIcon name={x.value} size={18} /> : undefined })),
  }
  const out: Record<FilterKey, () => Field> = {
    map: () => mapField(ctx, !!(search.against && keys.includes('against') && inWindow.get(search.against))),
    vs: () => vsField(ctx),
    against: () => againstField(ctx),
    weapon: () => weaponField(ctx),
    side: () => sideField(ctx),
    player: () => multiField(ctx, 'player', 'Player', 'All players'),
    agent: () => multiField(ctx, 'agent', 'Agent', 'All agents'),
    ability: () => abilityField(ctx),
  }
  const fields = [...keys.map((k) => out[k]()), ...extra]
  // the window's own size; `scope.maps` counts the cut inside it (against an opponent, on a map)
  const winCount = (f?.windows ?? []).find((w) => w.value === used || (w as { also?: string[] }).also?.includes(used))?.games
  return {
    windows,
    patches,
    hidden,
    labelOf: (v: string) => windowLabel(v),
    lastOff: (search.vs && keys.includes('vs')) || (search.against && keys.includes('against')) ? 'Not with an opponent: clear the opponent first' : undefined,
    window: current,
    answer: winCount !== undefined ? { value: used, games: winCount } : undefined,
    defaultWindow,
    onWindow: (w: string) => set({ window: w === defaultWindow ? undefined : w }),
    fields,
    onClear: () => {
      extra.forEach((x) => x.onChange([]))
      navigate({ to: '.', search: {} })
    },
  }
}
