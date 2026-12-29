import { expect, it } from 'vitest'
import type { Player } from '@/api/generated'
import { amountText, playersUsage, scaleTo, Use, usageOf } from '@/components/utility/usage-data'

const utility = (maps: number, used = 0, unused = 0) => ({
  maps,
  kinds: [{ kind: 'recon', used, unused }],
})
const player = (name: string, maps?: number) =>
  ({ name, agents: [{ agent: 'sova' }], utility: maps ? utility(maps) : null }) as unknown as Player

it('gives every kind in one order, also those without a number, and adds them up', () => {
  const kinds = [
    { kind: 'recon', used: 30, unused: 4 },
    { kind: 'smoke', used: 50, unused: 6 },
  ]
  const used = usageOf({ maps: 2, kinds }, Use.used)
  expect(used.total).toBe(80)
  expect(used.parts.map((p) => `${p.kind} ${p.count}`)).toEqual([
    'smoke 50',
    'flash 0',
    'stall 0',
    'recon 30',
    'placeable 0',
    'wall 0',
    'ultimate 0',
    'other 0',
  ])
  expect(usageOf({ maps: 2, kinds }, Use.unused).total).toBe(10)
})

it('takes the five players with the most maps and skips those without round detail', () => {
  const players = [
    player('a', 3),
    player('none'),
    player('b', 9),
    player('c', 9),
    player('d', 8),
    player('e', 1),
    player('f', 7),
  ]
  expect(playersUsage(players, Use.used).map((p) => p.name)).toEqual(['b', 'c', 'd', 'f', 'a'])
})

it('writes big numbers whole, small ones with a decimal, and never hides a rare one as zero', () => {
  expect([0, 0.02, 0.1, 5, 9.64, 9.96, 101.2].map(amountText)).toEqual([
    '0',
    '<0.1',
    '0.1',
    '5',
    '9.6',
    '10',
    '101',
  ])
})

it('ends the scale on a round step just above the highest bar', () => {
  expect(scaleTo(49)).toEqual({ top: 50, ticks: [0, 10, 20, 30, 40, 50] })
  expect(scaleTo(50).top).toBe(50)
  expect(scaleTo(84)).toEqual({ top: 100, ticks: [0, 20, 40, 60, 80, 100] })
  expect(scaleTo(0)).toEqual({ top: 1, ticks: [0, 1] })
})
