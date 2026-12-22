import { useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { useState } from 'react'
import type { AbilityRow, Role, Spot } from '@/api/generated'
import { useMapsUtility, useSpots } from '@/api/generated'
import { useTeamList } from '@/hooks/use-teams'
import { usePageMap } from '@/hooks/page-scope'
import { AGENT_ROLE, matchesAgent } from '@/lib/game/agents'
import { ok } from '@/lib/query/api'
import { agentKey, splitCsv, capitalise } from '@/lib/text/format'
import { abilityTitle, type Cell, cells, drawnLine } from '@/lib/map/layer'
import { percentText, solid } from '@/lib/stats/shapes'
import { useNoMap } from '@/hooks/use-no-map'

export const UtilityClass = {
  all: 'all',
  placeable: 'placeable',
  recon: 'recon',
  smoke: 'smoke',
  wall: 'wall',
  stall: 'stall',
  flash: 'flash',
  ultimate: 'ultimate',
  other: 'other',
} as const
export type UtilityClass = (typeof UtilityClass)[keyof typeof UtilityClass]

const CLASSES = [
  [UtilityClass.placeable, 'Placeables'],
  [UtilityClass.recon, 'Recon'],
  [UtilityClass.smoke, 'Smokes'],
  [UtilityClass.wall, 'Walls'],
  [UtilityClass.stall, 'Mollies, slows'],
  [UtilityClass.flash, 'Flashes'],
  [UtilityClass.ultimate, 'Ultimates'],
  [UtilityClass.other, 'Other'],
] as const
export const kindLabel = (kind: string) => CLASSES.find(([k]) => k === kind)?.[1] ?? kind
export const CLS_OPTIONS: readonly (readonly [UtilityClass, string])[] = [
  ...CLASSES,
  [UtilityClass.all, 'All'],
]
const rank = (c: string) => CLASSES.findIndex(([k]) => k === c)

export const ROLE_OPTIONS: readonly (readonly [Role | 'all', string])[] = [
  ['all', 'All roles'],
  ['duelist', 'Duelist'],
  ['initiator', 'Initiator'],
  ['controller', 'Controller'],
  ['sentinel', 'Sentinel'],
]

export const casts = (count: number, total: number) => ({ count, total })

export const castersOf = (rows: AbilityRow[], spots: Spot[] | undefined) => {
  const casters = new Map<string, Set<string>>()
  for (const r of rows) if (r.top_player) casters.set(r.ability, new Set([r.top_player]))
  for (const x of spots ?? [])
    x.players.forEach((p) =>
      (casters.get(x.ability) ?? casters.set(x.ability, new Set()).get(x.ability)!).add(p),
    )
  return casters
}

export const onSideOf = (all: Cell[], spots: Spot[] | undefined, side: string | undefined) => {
  const seen = new Set<string>()
  const here = new Set<string>()
  for (const c of all) {
    seen.add(c.ability ?? '')
    if (!side || c.side === side) here.add(c.ability ?? '')
  }
  for (const x of spots ?? []) {
    seen.add(x.ability)
    if (!side || x.side === side) here.add(x.ability)
  }
  return (a: string) => !side || here.has(a) || !seen.has(a)
}

type Shape = {
  rowsAll: AbilityRow[]
  spots: Spot[] | undefined
  all: Cell[]
  side?: string
  agent: string[]
  player: string[]
  ability?: string
  cls: UtilityClass
  role?: Role
}

export function shapeUtility({
  rowsAll,
  spots,
  all,
  side,
  agent,
  player,
  ability,
  cls,
  role,
}: Shape) {
  const casters = castersOf(rowsAll, spots)
  const onSide = onSideOf(all, spots, side)
  const pickable = rowsAll.filter(
    (r) =>
      matchesAgent(r.agent, agent) &&
      (!role || AGENT_ROLE[agentKey(r.agent)] === role) &&
      (!player.length || player.some((p) => casters.get(r.ability)?.has(p))) &&
      onSide(r.ability),
  )
  const base = pickable.filter((r) => !ability || r.ability === ability)
  // placed utility is the default view; a map with none shows every class instead
  // and an ability chosen by a link opens its own kind
  const own = pickable.find((r) => r.ability === ability)?.cls as UtilityClass | undefined
  const shown =
    own && cls !== UtilityClass.all
      ? own
      : cls === UtilityClass.placeable && !pickable.some((r) => r.cls === cls)
        ? UtilityClass.all
        : cls
  // every ability of the kind stays pickable while one of them is chosen
  const visible = pickable
    .filter((r) => shown === UtilityClass.all || r.cls === shown)
    .sort((a, b) => rank(a.cls) - rank(b.cls) || b.rounds.count - a.rounds.count)
  const rows = visible.filter((r) => base.includes(r))
  const allowed = new Set(rows.map((r) => r.ability))
  const inCell = (c: Cell) => (side ? c.side === side : true) && allowed.has(c.ability ?? '')
  const drawnCells = all.filter(inCell)
  const total = drawnCells.reduce((t, c) => t + c.count, 0)
  const sum = (f: (c: Cell) => boolean) => drawnCells.filter(f).reduce((t, c) => t + c.count, 0)
  const placed = base
    .filter((r) => r.cls === UtilityClass.placeable && solid(r.rounds))
    .sort((a, b) => b.rounds.count - a.rounds.count)
  const lines = placed.slice(0, 3).map((r) => ({
    row: r,
    lead: `${capitalise(r.agent)}'s ${abilityTitle(r.ability).toLowerCase()} goes down in ${percentText(r.rounds)} of rounds${side ? ' on both sides' : ''}.`,
  }))
  return {
    base,
    rows,
    drawnCells,
    allowed,
    visible,
    shown,
    total,
    sum,
    placed,
    lines,
    top: rows[0] ?? placed[0],
  }
}

export function useUtilityView() {
  const { team } = useParams({ from: '/teams/$team/utility' })
  const {
    side,
    against,
    agent: agentParam,
    player: playerParam,
    ability,
    map,
  } = useSearch({ from: '/teams/$team/utility' })
  const [agent, player] = [splitCsv(agentParam), splitCsv(playerParam)]
  const navigate = useNavigate()
  // the page needs a map the coach chose: no default
  const { window, played } = usePageMap(against)
  const enabled = { query: { enabled: !!team && !!map } }
  const q = useMapsUtility(team, { map: map ?? '', window, opponent: against }, enabled)
  const sp = useSpots(team, { map: map ?? '', window, opponent: against }, enabled)
  const teamName = useTeamList().name
  const layer = ok(q.data)
  const rowsAll = ok(sp.data)?.abilities ?? []
  const noMap = useNoMap('Utility', team, window, against, map)
  const [cls, setCls] = useState<UtilityClass>(UtilityClass.placeable)
  const [role, setRole] = useState<Role | 'all'>('all')
  const [hover, setHover] = useState<string>()

  const all = layer ? cells(layer) : []
  const shaped = shapeUtility({
    rowsAll,
    spots: ok(sp.data)?.spots,
    all,
    side,
    agent,
    player,
    ability,
    cls,
    role: role === 'all' ? undefined : role,
  })
  const on = hover ?? (ability && shaped.allowed.has(ability) ? ability : undefined)
  const againstName = against && teamName(against)
  const drawn = drawnLine(
    rowsAll.map((r) => ({
      ability: r.ability,
      casts_drawn: r.drawn ?? 0,
      casts_total: r.drawn === undefined ? null : r.uses.count,
    })),
    ability,
  )
  return {
    team,
    side,
    against,
    againstName,
    agent,
    player,
    ability,
    window,
    map,
    q,
    sp,
    layer,
    rowsAll,
    noMap,
    played,
    cls,
    setCls,
    role,
    setRole,
    spotsOut: ok(sp.data),
    setHover,
    all,
    on,
    drawn,
    navigate,
    ...shaped,
  }
}
