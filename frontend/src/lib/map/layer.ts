import { type MapLayer, Side } from '@/api/generated'
import { countText } from '@/lib/stats/shapes'

export type Cell = {
  u: number
  v: number
  count: number
  side?: Side
  ability?: string
  rounds?: number
  roundsTotal?: number
  callout?: string
  window?: number
  player?: string
  agent?: string
}

const sideOf = (name: string | undefined) => Object.values(Side).find((s) => s === name)

export const DEFAULT_GRID = 20

export const cellToUv = (cell: number, grid = DEFAULT_GRID) => ({
  u: ((cell % grid) + 0.5) / grid,
  v: (Math.floor(cell / grid) + 0.5) / grid,
})

export function cells(layer: MapLayer): Cell[] {
  const col = (c: string) => layer.columns.indexOf(c)
  const [side, ability, count] = [col('side'), col('ability'), col('count')]
  const [rounds, total, callout] = [col('rounds'), col('total'), col('callout')]
  const [window, player, agent] = [col('window'), col('player'), col('agent')]
  return layer.rows.map((r, i) => ({
    u: layer.u?.[i] ?? 0,
    v: layer.v?.[i] ?? 0,
    count: r[count],
    side: sideOf(layer.names.side[r[side]]),
    ability: ability >= 0 ? layer.names.ability[r[ability]] : undefined,
    rounds: rounds >= 0 ? r[rounds] : undefined,
    roundsTotal: total >= 0 ? r[total] : undefined,
    callout: callout >= 0 ? layer.names.callout?.[r[callout]] : undefined,
    window: window >= 0 ? r[window] : undefined,
    player: player >= 0 ? layer.names.player?.[r[player]] : undefined,
    agent: agent >= 0 ? layer.names.agent?.[r[agent]] : undefined,
  }))
}

export const abilityTitle = (a: string) =>
  a.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase())

export function drawnLine(
  abilities: { ability: string; casts_drawn: number; casts_total: number | null }[],
  ability?: string,
) {
  const rows = ability
    ? abilities.filter((a) => a.ability === ability)
    : abilities.filter((a) => a.casts_total !== null)
  if (rows.length === 0 || rows.some((a) => a.casts_total === null)) return undefined
  const [drawn, total] = [
    rows.reduce((t, a) => t + a.casts_drawn, 0),
    rows.reduce((t, a) => t + (a.casts_total ?? 0), 0),
  ]
  return `${ability ? `${abilityTitle(ability)}: ` : ''}${countText(drawn)}/${countText(total)} casts drawn on the map.`
}
