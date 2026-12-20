import { useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { useState } from 'react'
import type { AbilityRow, BuyKind, Role, Spot } from '@/api/generated'
import { useMapsUtility, useSpots } from '@/api/generated'
import { useTeamList } from '@/hooks/use-teams'
import { usePageMap } from '@/hooks/page-scope'
import { AGENT_ROLE, matchesAgent } from '@/lib/game/agents'
import { ok } from '@/lib/query/api'
import { agentKey, splitCsv, capitalise } from '@/lib/text/format'
import { abilityTitle, type Cell, cells, drawnLine } from '@/lib/map/layer'
import { percentText, solid } from '@/lib/stats/shapes'
import { useNoMap } from '@/hooks/use-no-map'
import { usePin } from '@/hooks/use-pin'
import { markId, utilityMarks } from '@/lib/map/utility-marks'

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
  [UtilityClass.placeable, 'Placed', 'traps, cameras, walls and sensors'],
  [UtilityClass.recon, 'Recon', 'darts, drones, bolts'],
  [UtilityClass.smoke, 'Smokes', 'vision blockers'],
  [UtilityClass.wall, 'Walls', 'barriers and lines of fire'],
  [UtilityClass.stall, 'Stalls', 'slows, stuns, nets'],
  [UtilityClass.flash, 'Flashes', 'blinds'],
  [UtilityClass.ultimate, 'Ultimates', ''],
  [UtilityClass.other, 'Other', ''],
] as const
export const CLS_OPTIONS: readonly (readonly [UtilityClass, string])[] = [
  [UtilityClass.all, 'All classes'],
  ...CLASSES.map(([k, l]) => [k, l] as const),
]
export const classHeading = (c: string) => CLASSES.find(([k]) => k === c)
const rank = (c: string) => CLASSES.findIndex(([k]) => k === c)

export const ROLE_OPTIONS: readonly (readonly [Role | 'all', string])[] = [
  ['all', 'All roles'],
  ['duelist', 'Duelist'],
  ['initiator', 'Initiator'],
  ['controller', 'Controller'],
  ['sentinel', 'Sentinel'],
]
export const BUY_OPTIONS: readonly (readonly [BuyKind | 'all', string])[] = [
  ['all', 'All rounds'],
  ['pistol', 'Pistol'],
  ['eco', 'Eco'],
  ['half', 'Half buy'],
  ['full', 'Full buy'],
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
  buy?: BuyKind
  pin?: string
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
  buy,
  pin,
}: Shape) {
  const casters = castersOf(rowsAll, spots)
  const onSide = onSideOf(all, spots, side)
  const base = rowsAll.filter(
    (r) =>
      matchesAgent(r.agent, agent) &&
      (!role || AGENT_ROLE[agentKey(r.agent)] === role) &&
      (!buy || (spots ?? []).some((x) => x.ability === r.ability && !!x.by_buy?.[buy]?.count)) &&
      (!player.length || player.some((p) => casters.get(r.ability)?.has(p))) &&
      (!ability || r.ability === ability) &&
      onSide(r.ability),
  )
  const rows = base
    .filter((r) => cls === UtilityClass.all || r.cls === cls)
    .sort((a, b) => rank(a.cls) - rank(b.cls) || b.rounds.count - a.rounds.count)
  const allowed = new Set(rows.map((r) => r.ability))
  const inCell = (c: Cell) => (side ? c.side === side : true) && allowed.has(c.ability ?? '')
  const pinned = pin
    ? new Set(all.filter((c) => markId(c) === pin).map((c) => c.ability))
    : undefined
  const visible = rows.filter((r) => !pinned || pinned.has(r.ability))
  const drawnCells = all.filter(inCell)
  const total = drawnCells.reduce((t, c) => t + c.count, 0)
  const agentOf = (a: string) => rowsAll.find((r) => r.ability === a)?.agent
  const points = utilityMarks(drawnCells).map(({ abilities: best, ...m }) => ({
    ...m,
    agent: agentOf(best[0][0]) && capitalise(agentOf(best[0][0])!),
    ability: best[0][0],
    abilities: best.map(([a]) => a),
    label:
      best.length > 1
        ? `${abilityTitle(best[0][0])} and ${best.length - 1} more`
        : abilityTitle(best[0][0]),
    rate: casts(m.weight, total),
    best,
  }))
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
    total,
    points,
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
  } = useSearch({ from: '/teams/$team/utility' })
  const [agent, player] = [splitCsv(agentParam), splitCsv(playerParam)]
  const navigate = useNavigate()
  const { window, map } = usePageMap(against)
  const enabled = { query: { enabled: !!team && !!map } }
  const q = useMapsUtility(team, { map: map ?? '', window, opponent: against }, enabled)
  const sp = useSpots(team, { map: map ?? '', window, opponent: against }, enabled)
  const teamName = useTeamList().name
  const layer = ok(q.data)
  const rowsAll = ok(sp.data)?.abilities ?? []
  const noMap = useNoMap('Utility', team, window, against, map)
  const [cls, setCls] = useState<UtilityClass>(UtilityClass.all)
  const [role, setRole] = useState<Role | 'all'>('all')
  const [buy, setBuy] = useState<BuyKind | 'all'>('all')
  const [draw, setDraw] = useState(false)
  const [hover, setHover] = useState<string>()
  const [pin, setPin] = usePin([
    team,
    window,
    map,
    against,
    side,
    agentParam,
    playerParam,
    ability,
    cls,
    role,
    buy,
  ])
  const [dot, setDot] = useState<string>()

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
    buy: buy === 'all' ? undefined : buy,
    pin,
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
    cls,
    setCls,
    role,
    setRole,
    buy,
    setBuy,
    draw,
    setDraw,
    spotsOut: ok(sp.data),
    setHover,
    pin,
    setPin,
    dot,
    setDot,
    all,
    on,
    drawn,
    navigate,
    ...shaped,
  }
}
