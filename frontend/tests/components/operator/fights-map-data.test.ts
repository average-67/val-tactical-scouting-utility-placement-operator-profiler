import { expect, it } from 'vitest'
import type { FightCell } from '@/api/generated'
import { fightMarks } from '@/components/operator/fights-data'

const cell = (n: number, count: number, side = 'attacker', kind = 'kill') =>
  ({ cell: n, count: { count, total: 100 }, side, kind, u: 0, v: 0, callout: null }) as FightCell

it('keeps one side and kind, most first, at most 8', () => {
  const cells = [
    ...Array.from({ length: 10 }, (_, i) => cell(i, i + 1)),
    cell(50, 99, 'defender'),
    cell(51, 99, 'attacker', 'death'),
    cell(52, 0),
  ]
  const m = fightMarks(cells, 'attacker', 'kill')
  expect(m).toHaveLength(8)
  expect(m[0].cell).toBe(9)
  expect(m.some((c) => c.cell >= 50)).toBe(false)
})
