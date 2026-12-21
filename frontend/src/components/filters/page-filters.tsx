import { useNavigate } from '@tanstack/react-router'
import { useEffect, type ReactNode } from 'react'
import type { FiltersOut } from '@/api/generated'
import type { Scope } from '@/lib/nav/scope'
import { Weapon } from '@/api/generated'
import { useFilterValues, useMaps } from '@/api/generated'
import { ok } from '@/lib/query/api'
import { mapTitle, splitCsv, capitalise, SIDE_CHOICES } from '@/lib/text/format'
import { abilityTitle } from '@/lib/map/layer'
import { rememberMyTeam } from '@/lib/teams/my-team'
import { usePageMap, useOpponentMaps } from '@/hooks/page-scope'
import { LAYERED, MIN_HELD, WEAPONS } from '@/lib/game/weapons'
import { useWeaponRounds } from '@/hooks/use-weapon-rounds'
import { windowLabel } from '@/lib/nav/window'
import { AgentIcon } from '@/components/shared/agent-icon'
import { MapImage } from '@/components/shared/map-image'
import { AbilityIcon, WeaponImage } from '@/components/shared/icons'
import { resolveWindow, windowAnswer, windowChoices } from './filter-derive'
import { type Choice, type Field, FilterPanel } from './filter-panel'
import { usePageSearch, useRouteTeam, useTeamList } from '@/hooks/use-teams'
import { useCarry } from '@/lib/nav/carry'

export type FilterKey =
  | 'map'
  | 'vs'
  | 'against'
  | 'side'
  | 'player'
  | 'agent'
  | 'ability'
  | 'weapon'

export type FilterLabels = Partial<Record<FilterKey, string>>

type TeamOption = { slug: string; name: string }

type FilterProps = {
  keys: FilterKey[]
  abilities?: Choice[]
  required?: FilterKey[]
  labels?: FilterLabels
  scope?: Scope
  extra?: Field[]
  defaultWindow?: string
  yours?: boolean
  actions?: ReactNode
}

export function PageFilters(props: FilterProps) {
  return (
    <FilterPanel
      {...useFilterFields(props)}
      total={props.scope?.games}
      unit="maps"
      actions={props.actions}
    />
  )
}

type Search = ReturnType<typeof usePageSearch>
type Ctx = {
  search: Search
  team: string
  required: FilterKey[]
  labels: FilterLabels
  abilities?: Choice[]
  yours?: boolean
  set: (patch: Record<string, string | undefined>) => void
  name: (slug: string) => string
  teams: TeamOption[]
  mapList: string[]
  map?: string
  played: Map<string, number | null>
  used: string
  listed: Map<string, { maps: number }>
  inWindow: Map<string, { maps: number }>
  yourMaps: Map<string, number | null>
  rounds: ReturnType<typeof useWeaponRounds>
  g?: FiltersOut
  choicesOf: (kind: 'agent' | 'player') => Choice[]
}

const byOff = (a: Choice, b: Choice) => Number(!!a.off) - Number(!!b.off)

const multiField = (c: Ctx, key: 'player' | 'agent', label: string, any: string): Field => ({
  key,
  label,
  any,
  multi: true,
  choices: c.choicesOf(key),
  values: splitCsv(c.search[key]),
  onChange: (v) => c.set({ [key]: v.join(',') || undefined }),
})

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
      icon: <MapImage map={m} width={40} height={22} />,
      note: c.played.get(m) ? `${c.played.get(m)} maps` : undefined,
      off:
        c.played.has(m) && c.played.get(m) !== 0
          ? undefined
          : against
            ? `No maps against ${c.name(c.search.against ?? '')} on ${mapTitle(m)} in ${windowLabel(c.used)}`
            : c.played.size > 0
              ? `No maps on ${mapTitle(m)} in ${windowLabel(c.used)}`
              : undefined,
    })),
  onChange: (v) => c.set({ map: v[0] }),
})

const vsField = (c: Ctx): Field => ({
  key: 'vs',
  pin: true,
  label: c.labels.vs ?? 'Opponent',
  any: c.required.includes('vs') ? 'Choose a team' : 'Any team',
  required: c.required.includes('vs'),
  values: c.search.vs ? [c.search.vs] : [],
  choices: c.teams
    .filter((t) => t.slug !== c.team)
    .map((t) => ({
      value: t.slug,
      label: t.name,
      note: c.yours && c.yourMaps.get(t.slug) ? `${c.yourMaps.get(t.slug)} maps` : undefined,
    }))
    .sort(byOff),
  onChange: (v) => {
    if (v[0]) rememberMyTeam(v[0])
    c.set({ vs: v[0] })
  },
})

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
    }))
    .sort(byOff),
  onChange: (v) => c.set({ against: v[0] }),
})

const weaponField = (c: Ctx, wait = WEAPONS.every((w) => !c.rounds[w])): Field => ({
  key: 'weapon',
  label: 'Weapon',
  any: 'Operator',
  required: true,
  values: [c.search.weapon ?? Weapon.operator],
  choices: WEAPONS.map((w) => ({
    value: w,
    label: capitalise(w),
    icon: (
      <span aria-hidden className="inline-flex">
        <WeaponImage weapon={w} width={52} />
      </span>
    ),
    wait,
    note: wait
      ? LAYERED.includes(w)
        ? '00 of 000 rounds'
        : undefined
      : c.rounds[w] && c.rounds[w].held >= MIN_HELD
        ? `${c.rounds[w].held} of ${c.rounds[w].of} rounds`
        : undefined,
    off:
      c.rounds[w] && w !== (c.search.weapon ?? Weapon.operator) && c.rounds[w].held < MIN_HELD
        ? `Held in too few rounds${c.search.against ? ` against ${c.name(c.search.against)}` : ''}${c.search.map ? ` on ${mapTitle(c.search.map)}` : ''}; ${MIN_HELD}+ needed`
        : undefined,
  })),
  onChange: (v) => c.set({ weapon: v[0] === Weapon.operator ? undefined : v[0] }),
})

const sideField = (c: Ctx): Field => ({
  key: 'side',
  label: 'Side',
  any: 'Both',
  segmented: true,
  values: c.search.side ? [c.search.side] : [],
  choices: SIDE_CHOICES,
  onChange: (v) => c.set({ side: v[0] }),
})

const abilityField = (c: Ctx): Field => ({
  key: 'ability',
  label: 'Ability',
  any: 'All abilities',
  values: c.search.ability ? [c.search.ability] : [],
  choices: (c.abilities ?? []).map((o) => ({
    ...o,
    label: o.label || abilityTitle(o.value),
    icon: <AbilityIcon ability={o.value} size={16} />,
  })),
  onChange: (v) => c.set({ ability: v[0] }),
})

const valueChoices = (g: FiltersOut | undefined, kind: 'agent' | 'player'): Choice[] =>
  ((kind === 'agent' ? g?.agents : g?.players) ?? []).map((x) => ({
    value: x.value,
    label: capitalise(x.value),
    count: x.maps,
    icon: kind === 'agent' ? <AgentIcon name={x.value} size={18} /> : undefined,
  }))

function useFilterData(keys: FilterKey[], search: Search, team: string, pageDefault?: string) {
  const window = search.window ?? pageDefault
  const all = useFilterValues(team, { window }, { query: { enabled: !!team } })
  const base = useFilterValues(team, { map: search.map }, { query: { enabled: !!team } })
  const onMap = useFilterValues(
    team,
    { window, map: search.map },
    { query: { enabled: !!team && !!search.map } },
  )
  const page = usePageMap(
    keys.includes('against') ? search.against : undefined,
    keys.includes('map'),
  )
  const f = ok(all.data)
  const g = (search.map ? ok(onMap.data) : undefined) ?? f
  const rounds = useWeaponRounds(
    team,
    { window: search.window, map: search.map, against: search.against },
    keys.includes('weapon'),
  )
  return {
    f,
    g,
    base: ok(base.data),
    page,
    rounds,
    loading: all.isLoading,
    listed: new Map(g?.opponents?.map((o) => [o.value, o])),
    inWindow: new Map(f?.opponents?.map((o) => [o.value, o])),
  }
}

function useFilterFields({
  keys,
  abilities,
  required = [],
  labels = {},
  scope,
  extra = [],
  defaultWindow: pageDefault,
  yours,
}: FilterProps) {
  const { maps: yourMaps } = useOpponentMaps()
  const team = useRouteTeam() ?? ''
  const search = usePageSearch()
  const navigate = useNavigate()
  const maps = useMaps()
  const { list: teams, name } = useTeamList()
  const data = useFilterData(keys, search, team, pageDefault)
  const { f, g, base, page, listed, inWindow } = data
  const { defaultWindow, current, used } = resolveWindow(scope, search.window, pageDefault)
  const pageMap = required.includes('map') ? page.map : undefined
  useEffect(() => {
    useCarry.setState({ pageMap })
  }, [pageMap])
  const set = (patch: Record<string, string | undefined>) => {
    // the map and the opponent go with the coach to the next page
    for (const key of ['map', 'vs'] as const)
      if (key in patch) useCarry.getState().set(key, patch[key])
    return navigate({ to: '.', search: { ...search, ...patch } })
  }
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
    map: search.map ?? (required.includes('map') ? page.map : undefined),
    played: page.played,
    used,
    listed,
    inWindow,
    yourMaps,
    rounds: data.rounds,
    g: search.map ? g : undefined,
    choicesOf: (kind) => valueChoices(g, kind),
  }
  const against = !!(search.against && keys.includes('against') && inWindow.get(search.against))
  const out: Record<FilterKey, () => Field> = {
    map: () => mapField(ctx, against),
    vs: () => vsField(ctx),
    against: () => againstField(ctx),
    weapon: () => weaponField(ctx),
    side: () => sideField(ctx),
    player: () => multiField(ctx, 'player', 'Player', 'All players'),
    agent: () => multiField(ctx, 'agent', 'Agent', 'All agents'),
    ability: () => abilityField(ctx),
  }
  return {
    windows: windowChoices(base),
    window: current,
    answer: windowAnswer(f, used),
    defaultWindow,
    loading: data.loading,
    onWindow: (w: string) => set({ window: w === defaultWindow ? undefined : w }),
    // the map and the opponent are set once, in the sidebar, for every page
    fields: [...keys.filter((k) => k !== 'map' && k !== 'vs').map((k) => out[k]()), ...extra],
    onClear: () => {
      extra.forEach((x) => x.onChange([]))
      for (const key of ['map', 'vs'] as const) if (keys.includes(key)) useCarry.getState().set(key)
      navigate({ to: '.', search: {} })
    },
  }
}
