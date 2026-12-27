import { expect, it } from 'vitest'
import { brush, drift, gaps, ground, left } from '@/lib/app/snow-pile'

const total = (pile: ReturnType<typeof ground>) => pile.reduce((n, c) => n + left(c), 0)

it('a drift ends on the page and never starts again after its end', () => {
  const has = drift(400, { peak: 5, reach: 52, deep: 3.1, seed: 1 }).map((c) => left(c) > 0)
  const end = has.indexOf(false, has.indexOf(true))
  expect(end).toBeGreaterThan(30)
  expect(has.slice(end)).not.toContain(true)
})

it('brushing takes snow near the hand only, and never more than there is', () => {
  const pile = ground(60, 2)
  expect(brush(pile, 30, 2, 1)).toEqual([28, 29, 30, 31, 32])
  for (let i = 0; i < 20; i++) brush(pile, 30, 2, 3)
  expect(left(pile[30])).toBe(0)
  expect(left(pile[20])).toBeGreaterThan(0)
  expect(brush(pile, 30, 0, 3)).toEqual([])
})

it('asks for one flake for each missing layer that has none on its way', () => {
  const pile = ground(60, 2)
  const before = total(pile)
  expect(gaps(pile, [])).toEqual([])
  brush(pile, 10, 1, 2)
  expect(gaps(pile, [])).toHaveLength(before - total(pile))
  expect(gaps(pile, [])).toEqual([9, 10, 10, 11])
  const coming: number[] = []
  coming[10] = 1
  expect(gaps(pile, coming)).toEqual([9, 10, 11])
})
