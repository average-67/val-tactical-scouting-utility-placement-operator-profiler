import { expect, it } from 'vitest'
import {
  brush,
  drift,
  ground,
  left,
  missing,
  reach,
  room,
  settle,
  thin,
} from '@/lib/app/winter/snow-pile'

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

it('flakes fill the gap close by, and nothing grows over its full height', () => {
  const pile = ground(60, 2)
  const full = total(pile)
  brush(pile, 10, 1, 2)
  expect(total(pile)).toBe(full - 4)
  settle(pile, 40, 4, 5)
  expect(total(pile)).toBe(full - 4)
  settle(pile, 12, 3, 5)
  expect(total(pile)).toBe(full - 1)
  settle(pile, 12, 50, 5)
  expect(total(pile)).toBe(full)
})

it('starts thin, with about the same share missing everywhere', () => {
  const pile = drift(100, { peak: 5, reach: 52, deep: 3.1, seed: 1 })
  thin(pile, 0.5)
  expect(missing(pile)).toBeGreaterThan(0.35)
  expect(missing(pile)).toBeLessThan(0.65)
})

it('snow grows from the edge, cell by cell, to its full shape', () => {
  const c = { up: 3, down: 2, gone: 0 }
  const seen = Array.from({ length: room(c) }, (_, i) => reach(c, i + 1))
  expect(seen[0]).toEqual({ over: 0, under: 0 })
  expect(seen.at(-1)).toEqual({ over: 3, under: 2 })
  seen.forEach((r, i) => expect(r.over + r.under).toBe(i))
})
