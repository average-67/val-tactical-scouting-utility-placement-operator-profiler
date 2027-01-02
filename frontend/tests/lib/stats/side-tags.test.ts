import { expect, it } from 'vitest'
import { sideTag } from '@/lib/stats/side-tags'

const on = (won: number, total: number, open?: number) => ({
  won: { count: won, total },
  ...(open !== undefined && { open_picked: { count: open, total: 100 } }),
})

it('names the one thing that is true of a pick, else its place', () => {
  const all = [on(10, 20, 30), on(16, 20, 10), on(8, 20, 40), on(5, 20, 5)]
  expect(all.slice(1).map((one, i) => sideTag(one, all, i))).toEqual([
    'Wins most on it',
    'Most taken when open',
    undefined,
  ])
  expect(sideTag(on(1, 20), [on(10, 20), on(1, 20)], 0)).toBe('Second choice')
})

it('calls nothing the best from a few games', () => {
  const all = [on(10, 20), on(3, 3)]
  expect(sideTag(all[1]!, all, 0)).toBe('Second choice')
})
