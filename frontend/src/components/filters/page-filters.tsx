import { useNavigate } from '@tanstack/react-router'
import { useEffect, type ReactNode } from 'react'
import type { FiltersOut } from '@/api/generated'
import type { Scope } from '@/lib/nav/scope'
import { Weapon } from '@/api/generated'
import { useFilterValues, useMaps } from '@/api/generated'
import { ok } from '@/lib/query/api'
import { mapTitle, splitCsv, capitalise, SIDE_CHOICES } from '@/lib/text/format'
import { abilityTitle } from '@/lib/map/layer'
import { usePageMap } from '@/hooks/page-scope'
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

export type FilterKey = 'map' | 'against' | 'side' | 'player' | 'agent' | 'ability' | 'weapon'

type TeamOption = { slug: string; name: string }

type FilterProps = {
  keys: FilterKey[]
  abilities?: Choice[]
  required?: FilterKey[]
  scope?: Scope
  extra?: Field[]
  defaultWindow?: string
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
  next?: string // the next opponent, from the sidebar
  search: Search
  team: string
  required: FilterKey[]
  abilities?: Choice[]
  set: (patch: Record<string, string | undefined>) => void
  name: (slug: string) => string
  teams: TeamOption[]
  mapList: string[]
  map?: string
  played: Map<string, number | null>
  used: string
  listed: Map<string, { maps: number }>
  inWindow: Map<string, { maps: number }>
  rounds: ReturnType<typeof useWeaponRounds>
  g?: FiltersOut
  choicesOf: (kind: 'agent' | 'player') => Choice[]
}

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

// narrows the page to past games against the next opponent, the one set in the sidebar
const againstField = (c: Ctx): Field => {
  const shown = [...new Set([c.next, c.search.against].filter((t): t is string => !!t))]
  return {
    key: 'against',
    label: 'Games',
    any: 'All opponents',
    values: c.search.against ? [c.search.against] : [],
    choices: shown.map((t) => ({
      value: t,
      label: `Only vs ${c.name(t)}`,
      note: c.listed.get(t)?.maps ? `${c.listed.get(t)?.maps} maps` : undefined,
    })),
    onChange: (v) => c.set({ against: v[0] }),
  }
}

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
        ? '00/000 rounds'
        : undefined
      : c.rounds[w] && c.rounds[w].held >= MIN_HELD
        ? `${c.rounds[w].held}/${c.rounds[w].of} rounds`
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
  scope,
  extra = [],
  defaultWindow: pageDefault,
}: FilterProps) {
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
    return () => {
      useCarry.setState({ pageMap: undefined })
    }
  }, [pageMap])
  const set = (patch: Record<string, string | undefined>) => {
    // the map and the opponent go with the coach to the next page
    for (const key of ['map', 'vs'] as const)
      if (key in patch) useCarry.getState().set(key, patch[key])
    return navigate({ to: '.', search: { ...search, ...patch } })
  }
  const next = useCarry((s) => s.vs)
  const ctx: Ctx = {
    next,
    search,
    team,
    required,
    abilities,
    set,
    name,
    teams,
    mapList: ok(maps.data) ?? [],
    map: search.map ?? (required.includes('map') ? page.map : undefined),
    played: page.played,
    used,
    listed,
    inWindow,
    rounds: data.rounds,
    g: search.map ? g : undefined,
    choicesOf: (kind) => valueChoices(g, kind),
  }
  const against = !!(search.against && keys.includes('against') && inWindow.get(search.against))
  const out: Record<FilterKey, () => Field> = {
    map: () => mapField(ctx, against),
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
    fields: [
      ...keys
        .filter((k) => k !== 'map')
        .map((k) => out[k]())
        // no opponent set: nothing to narrow to
        .filter((f) => f.key !== 'against' || f.choices.length > 0),
      ...extra,
    ],
    onClear: () => {
      extra.forEach((x) => x.onChange([]))
      // the sidebar's map and opponent stay: Clear resets this page's own filters
      navigate({ to: '.', search: { map: search.map, vs: search.vs } })
    },
  }
}
