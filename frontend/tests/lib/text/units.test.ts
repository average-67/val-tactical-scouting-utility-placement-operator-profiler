import { expect, it } from 'vitest'
import { gapInThousands, inThousands, signedText } from '@/lib/text/units'

it('writes a lead with its sign and a comma over 999', () => {
  expect([1760.6, -1760.6, 0, -0.4].map(signedText)).toEqual(['+1,761', '-1,761', '0', '0'])
})

it('writes money on a graph in thousands', () => {
  expect([20_128, 11_955, 240].map((n) => inThousands(n))).toEqual(['20.1k', '12.0k', '0.2k'])
  expect([-2_700, 1_000, 0, -30].map(gapInThousands)).toEqual(['-2.7k', '+1.0k', '0', '0'])
})
