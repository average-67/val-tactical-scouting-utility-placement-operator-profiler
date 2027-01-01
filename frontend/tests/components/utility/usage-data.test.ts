import { expect, it } from 'vitest'
import { amountText, Use, usageOf } from '@/components/utility/usage-data'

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
