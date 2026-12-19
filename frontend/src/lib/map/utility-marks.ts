import type { Side } from '@/api/generated'
import type { Cell } from './layer'

export type UtilityMark = {
  id: string
  u: number
  v: number
  weight: number
  side?: Side
  abilities: [string, number][]
}

export const markId = (c: Cell) => `${c.u},${c.v},${c.side}`

export function utilityMarks(cells: Cell[]): UtilityMark[] {
  const marks = new Map<string, { mark: UtilityMark; counts: Map<string, number> }>()
  for (const c of cells) {
    const id = markId(c)
    const at = marks.get(id) ?? {
      mark: { id, u: c.u, v: c.v, weight: 0, side: c.side, abilities: [] },
      counts: new Map(),
    }
    at.mark.weight += c.count
    at.counts.set(c.ability ?? '', (at.counts.get(c.ability ?? '') ?? 0) + c.count)
    marks.set(id, at)
  }
  return [...marks.values()].map(({ mark, counts }) => ({
    ...mark,
    abilities: [...counts.entries()].sort((a, b) => b[1] - a[1]),
  }))
}
