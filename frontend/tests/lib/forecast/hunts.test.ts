import { expect, it } from 'vitest'
import type { AbilityRow, Spot } from '@/api/generated'
import { hunts, spotNear } from '@/lib/forecast/hunts'

const spot = (ability: string, count: number, cell: number, more: Partial<Spot> = {}) =>
  ({
    ability,
    agent: 'vyse',
    cell,
    side: 'defender',
    callout: 'B Site',
    rounds: { count, total: 130 },
    ...more,
  }) as Spot

const abilities = [
  { ability: 'razorvine', cls: 'placeable' },
  { ability: 'shear', cls: 'wall' },
  { ability: 'dark-cover', cls: 'smoke' },
] as AbilityRow[]

it('asks for traps first, with their three most used spots on defence', () => {
  const spots = [
    spot('shear', 60, 1),
    spot('dark-cover', 99, 2),
    spot('razorvine', 10, 3),
    spot('razorvine', 50, 4),
    spot('razorvine', 30, 5),
    spot('razorvine', 20, 6),
    spot('razorvine', 90, 7, { side: 'attacker' }),
    spot('razorvine', 80, 8, { callout: 'Defender spawn' }),
    spot('shear', 3, 9, { agent: 'other', rounds: { count: 3, total: 4 } }),
  ]
  const found = hunts({ spots, abilities })
  expect(found.map((h) => [h.id, h.trap])).toEqual([
    ['vyse razorvine', true],
    ['vyse shear', false],
  ])
  expect(found[0].spots.map((s) => s.cell)).toEqual([4, 5, 6])
})

it('counts a mark within 10 m of a spot, and takes the nearest', () => {
  const frame = { grid: 20, metre: 0.0075 }
  const spots = [spot('razorvine', 50, 0), spot('razorvine', 30, 1)]
  expect(spotNear({ u: 0.07, v: 0.025 }, spots, frame)?.cell).toBe(1)
  expect(spotNear({ u: 0.025, v: 0.099 }, spots, frame)?.cell).toBe(0)
  expect(spotNear({ u: 0.025, v: 0.101 }, spots, frame)).toBeUndefined()
})
