import { useNavigate } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import type { FiltersOut } from '@/api/generated'
import { Role } from '@/api/generated'
import { useFilterValues } from '@/api/generated'
import { ok } from '@/lib/query/api'
import { splitCsv, capitalise, mapTitle, SIDE_CHOICES } from '@/lib/text/format'
import { ROLE_NAME, roleOf } from '@/lib/game/val-assets'
import { AgentIcon } from '@/components/shared/pictures/agent-icon'
import { SideDot } from '@/components/shared/pictures/icons'
import { MapImage } from '@/components/shared/pictures/map-image'
import { windowChoices } from './window-choices'
import { ALL_GAMES } from '@/lib/nav/window'
import { type Choice, type Field, FilterPanel, type Group } from './filter-panel'
import { useLineup } from '@/hooks/data/use-lineup'
import { usePageSearch, useRouteTeam, useTab, useTeamList } from '@/hooks/data/use-teams'
import { useCarry } from '@/lib/nav/carry'
import { unitCount } from '@/lib/text/units'

export type FilterKey =
  | 'map'
  | 'oneMap'
  | 'against'
  | 'side'
  | 'player'
  | 'agent'
  | 'holder'
  | 'onePlayer'

type TeamOption = { slug: string; name: string }

type FilterProps = {
  keys: FilterKey[]
  map?: string
  actions?: ReactNode
}

export function PageFilters(props: FilterProps) {
  return <FilterPanel {...useFilterFields(props)} unit="maps" actions={props.actions} />
}

type Search = ReturnType<typeof usePageSearch>
type Ctx = {
  tab?: string
  next?: string
  search: Search
  team: string
  set: (patch: Record<string, string | undefined>) => void
  name: (slug: string) => string
  teams: TeamOption[]
  listed: Map<string, { detail: number }>
  inWindow: Map<string, { games: number }>
  g?: FiltersOut
  choicesOf: (kind: 'agent' | 'player') => Choice[]
}

const WHOLE = 'whole'

const playerField = (c: Ctx, one: boolean): Field => ({
  key: 'player',
  label: 'Players',
  multi: true,
  segmented: true,
  group: 'who',
  choices: c.choicesOf('player'),
  values: splitCsv(c.search.player),
  onChange: (v) =>
    c.set(one ? { agent: undefined, player: v.at(-1) } : { player: v.join(',') || undefined }),
})

const agentFields = (c: Ctx, one: boolean): Field[] => {
  const picked = one && c.search.player ? [] : splitCsv(c.search.agent)
  const agents = c.choicesOf('agent')
  return [...Object.values(Role), undefined].flatMap((role) => {
    const own = agents.filter((x) => roleOf(x.value) === role)
    if (own.length === 0) return []
    const names = own.map((x) => x.value)
    const whole = !one && !!role && own.length > 1 && names.every((x) => picked.includes(x))
    return {
      key: role ?? 'other',
      label: role ? `${ROLE_NAME[role]}s` : 'Other agents',
      partial: true,
      multi: true,
      segmented: true,
      group: 'who' as const,
      choices: [
        ...(one || !role || own.length === 1
          ? []
          : [{ value: WHOLE, label: `All ${ROLE_NAME[role].toLowerCase()}s`, whole: true }]),
        ...own,
      ],
      values: [...(whole ? [WHOLE] : []), ...names.filter((x) => picked.includes(x))],
      onChange: (v) => {
        if (one) return c.set({ player: undefined, agent: v.at(-1) })
        const now = v.includes(WHOLE)
        const mine = now === whole ? v.filter((x) => x !== WHOLE) : now ? names : []
        c.set({
          agent: [...picked.filter((x) => !names.includes(x)), ...mine].join(',') || undefined,
        })
      },
    }
  })
}

const mapField = (c: Ctx, maps: FiltersOut['maps'] = [], shown = c.search.map): Field => ({
  key: 'map',
  label: 'Map',
  calls: c.tab === 'operator' && !shown,
  values: shown ? [shown] : [],
  choices: [...maps]
    .sort((a, b) => b.games - a.games)
    .map((m) => ({
      value: m.value,
      label: mapTitle(m.value),
      note: unitCount(m.games),
      icon: <MapImage map={m.value} width={48} height={24} />,
    })),
  onChange: (v) => c.set({ map: v.at(-1) }),
})

const countNote = (maps?: number) => (maps ? unitCount(maps) : undefined)

const againstField = (c: Ctx): Field => {
  const shown = [
    ...new Set([c.next, c.search.against].filter((t): t is string => !!t && t !== c.team)),
  ]
  return {
    key: 'against',
    label: 'Opponent',
    segmented: true,
    group: 'games',
    values: c.search.against ? [c.search.against] : [],
    choices: shown.map((t) => ({
      value: t,
      label: `Only vs ${c.name(t)}`,
      note: countNote(c.listed.get(t)?.detail),
    })),
    onChange: (v) => c.set({ against: v[0] }),
  }
}

const sideField = (c: Ctx): Field => ({
  key: 'side',
  label: 'Side',
  values: c.search.side ? [c.search.side] : [],
  choices: SIDE_CHOICES.map((x) => ({ ...x, icon: <SideDot side={x.value} /> })),
  onChange: (v) => c.set({ side: v[0] }),
})

const valueChoices = (
  g: FiltersOut | undefined,
  kind: 'agent' | 'player',
  picked: string[],
  lineup: { name: string }[],
): Choice[] => {
  const current = new Set(lineup.map((p) => p.name))
  const all = (kind === 'agent' ? g?.agents : g?.players) ?? []
  const known = kind === 'agent' || !lineup.length ? all : all.filter((p) => current.has(p.value))
  const gone = picked.filter((p) => !known.some((x) => x.value === p))
  return [
    ...known,
    ...(g ? gone.map((value) => all.find((x) => x.value === value) ?? { value, games: 0 }) : []),
  ].map((x) => ({
    value: x.value,
    label: kind === 'agent' ? capitalise(x.value) : x.value,
    count: x.games,
    icon:
      kind === 'agent' ? (
        <span aria-hidden className="inline-flex">
          <AgentIcon name={x.value} size={20} />
        </span>
      ) : undefined,
  }))
}

function useFilterData(search: Search, team: string) {
  const window = search.window ?? ALL_GAMES
  const all = useFilterValues(team, { window }, { query: { enabled: !!team } })
  const base = useFilterValues(team, { map: search.map }, { query: { enabled: !!team } })
  const onMap = useFilterValues(
    team,
    { window, map: search.map },
    { query: { enabled: !!team && !!search.map } },
  )
  const f = ok(all.data)
  const g = (search.map ? ok(onMap.data) : undefined) ?? f
  return {
    f,
    g,
    base: ok(base.data),
    loading: all.isLoading,
    listed: new Map(g?.opponents?.map((o) => [o.value, o])),
    inWindow: new Map(f?.opponents?.map((o) => [o.value, o])),
  }
}

function useFilterFields({ keys, map }: FilterProps) {
  const team = useRouteTeam() ?? ''
  const search = usePageSearch()
  const tab = useTab()
  const navigate = useNavigate()
  const { list: teams, name } = useTeamList()
  const { lineup } = useLineup()
  const data = useFilterData(search, team)
  const { f, g, base, listed, inWindow } = data
  const current = search.window ?? ALL_GAMES
  const set = (patch: Record<string, string | undefined>) =>
    navigate({ to: '.', search: { ...search, ...patch } })
  const next = useCarry((s) => s.vs)
  const ctx: Ctx = {
    tab,
    next,
    search,
    team,
    set,
    name,
    teams,
    listed,
    inWindow,
    g: search.map ? g : undefined,
    choicesOf: (kind) => valueChoices(g, kind, splitCsv(search[kind]), lineup),
  }
  const out: Record<FilterKey, () => Field[]> = {
    map: () => [mapField(ctx, f?.maps)],
    oneMap: () => [{ ...mapField(ctx, f?.maps, map), required: true }],
    against: () => [againstField(ctx)].filter((x) => x.choices.length > 0),
    side: () => [sideField(ctx)],
    player: () => [playerField(ctx, false)],
    agent: () => agentFields(ctx, false),
    holder: () => [playerField(ctx, true), ...agentFields(ctx, true)],
    onePlayer: () => [playerField(ctx, true)],
  }
  return {
    ...windowChoices(base, g),
    window: current,
    answer: f && { value: f.window.key, games: f.games },
    loading: data.loading,
    onWindow: (w: string) => set({ window: w === ALL_GAMES ? undefined : w }),
    fields: keys.flatMap((k) => out[k]()),
    onClear: (group?: Group) => {
      if (group === 'games') return set({ window: undefined, against: undefined })
      if (group === 'who') return set({ player: undefined, agent: undefined })
      const { map: _m, side: _s, player: _p, agent: _a, against: _g, window: _w, ...rest } = search
      void navigate({ to: '.', search: rest })
    },
  }
}
