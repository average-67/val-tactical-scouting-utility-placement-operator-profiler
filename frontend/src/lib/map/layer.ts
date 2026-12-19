import { type KillLine, type MapLayer, Side } from '@/api/generated'

export type Cell = { u: number; v: number; count: number; side?: Side; ability?: string }

const sideOf = (name: string | undefined) => Object.values(Side).find((s) => s === name)

export const DEFAULT_GRID = 20

export const cellToUv = (cell: number, grid = DEFAULT_GRID) => ({
  u: ((cell % grid) + 0.5) / grid,
  v: (Math.floor(cell / grid) + 0.5) / grid,
})

export function cells(layer: MapLayer): Cell[] {
  const col = (c: string) => layer.columns.indexOf(c)
  const [side, ability, count] = [col('side'), col('ability'), col('count')]
  return layer.rows.map((r, i) => ({
    u: layer.u?.[i] ?? 0,
    v: layer.v?.[i] ?? 0,
    count: r[count],
    side: sideOf(layer.names.side[r[side]]),
    ability: ability >= 0 ? layer.names.ability[r[ability]] : undefined,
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
  return `${ability ? `${abilityTitle(ability)}: ` : ''}${drawn} of ${total} casts drawn on the map.`
}

export type Uv = ReturnType<typeof cellToUv>

export type Shot = {
  id: string
  from: Uv
  to: Uv
  side: Side
  kills: number
  rounds: number
}

export function shots(lines: KillLine[] | undefined, grid: number): Shot[] {
  return (lines ?? []).map((l) => ({
    id: `${l.from_cell}-${l.to_cell}-${l.side}`,
    from: cellToUv(l.from_cell, grid),
    to: cellToUv(l.to_cell, grid),
    side: l.side,
    kills: l.kills,
    rounds: l.rounds,
  }))
}
