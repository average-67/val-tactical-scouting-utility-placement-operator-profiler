import { expect, it } from 'vitest'
import type { FightCell } from '@/api/generated'
import { fightMarks, fightPoint, gunKills } from '@/components/operator/fights-data'

const cell = (
  n: number,
  count: number,
  weapon: string | null = null,
  side = 'attacker',
  kind = 'kill',
  total = 100,
) =>
  ({
    cell: n,
    count: { count, total },
    side,
    kind,
    weapon,
    u: 0,
    v: 0,
    callout: `Place ${n}`,
    by: [],
  }) as FightCell
const pick = { side: 'attacker', kind: 'kill' } as const

it('keeps one side, kind and gun, most first, at most 10', () => {
  const cells = [
    ...Array.from({ length: 12 }, (_, i) => cell(i, i + 1)),
    cell(50, 99, null, 'defender'),
    cell(51, 99, null, 'attacker', 'death'),
    cell(52, 0),
    cell(9, 7, 'vandal'),
  ]
  const m = fightMarks(cells, pick)
  expect(m).toHaveLength(10)
  expect(m[0].cell).toBe(11)
  expect(m.every((c) => c.weapon === null && c.cell < 50)).toBe(true)
  expect(fightMarks(cells, { ...pick, weapon: 'vandal' })).toHaveLength(1)
})

it('orders the guns by all their kills', () => {
  const cells = [
    cell(1, 3, 'odin', 'attacker', 'kill', 5),
    cell(1, 2, 'vandal', 'attacker', 'kill', 80),
    cell(1, 2, 'judge', 'defender', 'kill', 90),
  ]
  expect(gunKills(cells).map((g) => g.gun)).toEqual(['judge', 'vandal', 'odin', 'operator'])
})

it('names a gun on a mark only when it made half of the kills', () => {
  const cells = [cell(1, 10), cell(1, 5, 'vandal'), cell(2, 10), cell(2, 4, 'vandal')]
  expect(fightPoint(cells, cells[0]).weapon).toBe('vandal')
  expect(fightPoint(cells, cells[2]).weapon).toBeUndefined()
})
