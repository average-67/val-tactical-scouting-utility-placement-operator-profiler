import type { MapLayer } from '@/api/generated'

export type Cell = { u: number; v: number; count: number; side: string; ability?: string }

/** Rows of a map layer as cells: u across and v down the minimap, 0..1, with string columns looked up. */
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

export const abilityTitle = (a: string) => a.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase())
