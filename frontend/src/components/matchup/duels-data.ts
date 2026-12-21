import type { HistoryMap, MapDuel } from '@/api/generated'

export const DuelMode = { all: 'all', first: 'first', operator: 'operator' } as const
export type DuelMode = (typeof DuelMode)[keyof typeof DuelMode]

export type DuelCell = { kills: number; deaths: number; diff: number }
export type DuelGrid = { rows: string[]; cols: string[]; cells: (DuelCell | null)[][]; top: number }

const of = (d: MapDuel, mode: DuelMode): [number, number] =>
  mode === DuelMode.first
    ? [d.first_kills, d.first_deaths]
    : mode === DuelMode.operator
      ? [d.operator_kills, d.operator_deaths]
      : [d.kills, d.deaths]

// Duels summed over the maps. Players on each side are the SIZE with the most kills + deaths (all kinds, so the
// grid keeps its shape when the mode changes). A pair with no kill in the mode is null.
export function duelGrid(maps: HistoryMap[], mode: DuelMode, size = 5): DuelGrid {
  const duels = maps.flatMap((m) => m.duels)
  const busiest = (key: 'player' | 'against') => {
    const n = new Map<string, number>()
    duels.forEach((d) => n.set(d[key], (n.get(d[key]) ?? 0) + d.kills + d.deaths))
    return [...n.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, size)
      .map(([k]) => k)
  }
  const [rows, cols] = [busiest('player'), busiest('against')]
  const cells = rows.map((r) =>
    cols.map((c) => {
      const [kills, deaths] = duels
        .filter((d) => d.player === r && d.against === c)
        .reduce(
          ([k, x], d) => {
            const [a, b] = of(d, mode)
            return [k + a, x + b] as [number, number]
          },
          [0, 0],
        )
      return kills + deaths === 0 ? null : { kills, deaths, diff: kills - deaths }
    }),
  )
  const top = Math.max(1, ...cells.flat().map((c) => Math.abs(c?.diff ?? 0)))
  return { rows, cols, cells, top }
}

export const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0')
