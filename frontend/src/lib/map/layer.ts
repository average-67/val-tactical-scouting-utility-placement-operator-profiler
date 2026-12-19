import type { KillLine, MapLayer } from '@/api/generated'

export type Cell = { u: number; v: number; count: number; side: string; ability?: string }

export function cells(layer: MapLayer): Cell[] {
  const col = (c: string) => layer.columns.indexOf(c)
  const [side, ability, count] = [col('side'), col('ability'), col('count')]
  return layer.rows.map((r, i) => ({
    u: layer.u?.[i] ?? 0,
    v: layer.v?.[i] ?? 0,
    count: r[count],
    side: layer.names.side[r[side]],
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

export type Shot = {
  id: string
  from: [number, number]
  to: [number, number]
  side: string
  kills: number
  rounds: number
}

export function shots(lines: KillLine[] = [], grid: number): Shot[] {
  const at = (c: number): [number, number] => [
    ((c % grid) + 0.5) / grid,
    (Math.floor(c / grid) + 0.5) / grid,
  ]
  return lines.map((l) => ({
    id: `${l.from_cell}-${l.to_cell}-${l.side}`,
    from: at(l.from_cell),
    to: at(l.to_cell),
    side: l.side,
    kills: l.kills,
    rounds: l.rounds,
  }))
}
