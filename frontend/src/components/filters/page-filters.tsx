import { useNavigate } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import type { FiltersOut } from '@/api/generated'
import type { Scope } from '@/lib/nav/scope'
import { Role, Weapon } from '@/api/generated'
import { useFilterValues } from '@/api/generated'
import { ok } from '@/lib/query/api'
import { mapTitle, splitCsv, capitalise, SIDE_CHOICES } from '@/lib/text/format'
import { ROLE_NAME, roleOf } from '@/lib/game/val-assets'
import { LAYERED, MIN_HELD, WEAPONS } from '@/lib/game/weapons'
import { useWeaponRounds } from '@/hooks/use-weapon-rounds'
import { AgentIcon } from '@/components/shared/agent-icon'
import { SideDot, WeaponImage } from '@/components/shared/icons'
import { patchChoices, windowAnswer, windowChoices } from './filter-derive'
import { WindowKind } from '@/lib/nav/window'
import { type Choice, type Field, FilterPanel, type Group } from './filter-panel'
import { usePageSearch, useRouteTeam, useTeamList } from '@/hooks/use-teams'
import { carry, useCarry } from '@/lib/nav/carry'

export type FilterKey = 'against' | 'side' | 'player' | 'agent' | 'holder' | 'weapon'

type TeamOption = { slug: string; name: string }

type FilterProps = {
  keys: FilterKey[]
  scope?: Scope
  actions?: ReactNode
}

export function PageFilters(props: FilterProps) {
  return <FilterPanel {...useFilterFields(props)} unit="maps" actions={props.actions} />
}

type Search = ReturnType<typeof usePageSearch>
type Ctx = {
  next?: string
  search: Search
  team: string
  set: (patch: Record<string, string | undefined>) => void
  name: (slug: string) => string
  teams: TeamOption[]
  listed: Map<string, { detail: number }>
  inWindow: Map<string, { games: number }>
  rounds: ReturnType<typeof useWeaponRounds>
  g?: FiltersOut
  choicesOf: (kind: 'agent' | 'player') => Choice[]
}

const WHOLE = 'whole'

const playerField = (c: Ctx, one: boolean): Field => ({
  key: 'player',
  label: 'Players',
  any: 'Everyone',
  multi: true,
  segmented: true,
  group: 'who',
  choices: c.choicesOf('player'),
  values: splitCsv(c.search.player),
  onChange: (v) =>
    c.set(one ? { agent: undefined, player: v.at(-1) } : { player: v.join(',') || undefined }),
})

// one row of agents a role, with a chip for the whole role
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
      any: 'All agents',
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

const againstField = (c: Ctx): Field => {
  const shown = [...new Set([c.next, c.search.against].filter((t): t is string => !!t))]
  return {
    key: 'against',
    label: 'Opponent',
    any: 'All opponents',
    segmented: true,
    group: 'games',
    values: c.search.against ? [c.search.against] : [],
    choices: shown.map((t) => ({
      value: t,
      label: `Only vs ${c.name(t)}`,
      note: c.listed.get(t)?.detail ? `${c.listed.get(t)?.detail} maps` : undefined,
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
  onChange: (v) =>
    c.set({
      weapon: v[0] === Weapon.operator ? undefined : v[0],
      ...(LAYERED.some((w) => w === v[0]) ? {} : { agent: undefined, player: undefined }),
    }),
})

const sideField = (c: Ctx): Field => ({
  key: 'side',
  label: 'Side',
  any: 'Both sides',
  segmented: true,
  values: c.search.side ? [c.search.side] : [],
  choices: SIDE_CHOICES.map((x) => ({ ...x, icon: <SideDot side={x.value} /> })),
  onChange: (v) => c.set({ side: v[0] }),
})

const valueChoices = (g: FiltersOut | undefined, kind: 'agent' | 'player'): Choice[] =>
  ((kind === 'agent' ? g?.agents : g?.players) ?? []).map((x) => ({
    value: x.value,
    label: kind === 'agent' ? capitalise(x.value) : x.value,
    count: x.games,
    icon:
      kind === 'agent' ? (
        <span aria-hidden className="inline-flex">
          <AgentIcon name={x.value} size={18} />
        </span>
      ) : undefined,
  }))

function useFilterData(keys: FilterKey[], search: Search, team: string) {
  const window = search.window ?? WindowKind.all
  const all = useFilterValues(team, { window }, { query: { enabled: !!team } })
  const base = useFilterValues(team, { map: search.map }, { query: { enabled: !!team } })
  const onMap = useFilterValues(
    team,
    { window, map: search.map },
    { query: { enabled: !!team && !!search.map } },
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
    rounds,
    loading: all.isLoading,
    listed: new Map(g?.opponents?.map((o) => [o.value, o])),
    inWindow: new Map(f?.opponents?.map((o) => [o.value, o])),
  }
}

function useFilterFields({ keys, scope }: FilterProps) {
  const team = useRouteTeam() ?? ''
  const search = usePageSearch()
  const navigate = useNavigate()
  const { list: teams, name } = useTeamList()
  const data = useFilterData(keys, search, team)
  const { f, g, base, listed, inWindow } = data
  const current = search.window ?? WindowKind.all
  const set = (patch: Record<string, string | undefined>) => {
    for (const key of ['map', 'vs'] as const) if (key in patch) carry(key, patch[key])
    return navigate({ to: '.', search: { ...search, ...patch } })
  }
  const next = useCarry((s) => s.vs)
  const ctx: Ctx = {
    next,
    search,
    team,
    set,
    name,
    teams,
    listed,
    inWindow,
    rounds: data.rounds,
    g: search.map ? g : undefined,
    choicesOf: (kind) => valueChoices(g, kind),
  }
  const out: Record<FilterKey, () => Field[]> = {
    against: () => [againstField(ctx)].filter((x) => x.choices.length > 0),
    weapon: () => [weaponField(ctx)],
    side: () => [sideField(ctx)],
    player: () => [playerField(ctx, false)],
    agent: () => agentFields(ctx, false),
    holder: () => [playerField(ctx, true), ...agentFields(ctx, true)],
  }
  return {
    windows: windowChoices(base),
    window: current,
    answer: windowAnswer(f, scope?.window ?? current),
    patches: patchChoices(base),
    ranges: base?.ranges,
    loading: data.loading,
    onWindow: (w: string) => set({ window: w === WindowKind.all ? undefined : w }),
    fields: keys.flatMap((k) => out[k]()),
    onClear: (group?: Group) => {
      if (group === 'games') return set({ window: undefined, against: undefined })
      if (group === 'who') return set({ player: undefined, agent: undefined })
      void navigate({ to: '.', search: { map: search.map, vs: search.vs } })
    },
  }
}
