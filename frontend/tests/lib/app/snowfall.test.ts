import { expect, it } from 'vitest'
import { sky, snowOn } from '@/lib/app/winter/snowfall'

it('keeps the same number of flakes and sends a fallen one back to the top', () => {
  const air = sky(100, 100, 1000)
  air.flakes[0].y = 1000
  snowOn(air, { t: 0, dt: 0.03, pace: 1 })
  expect(air.flakes).toHaveLength(10)
  expect(air.flakes[0].y).toBeLessThan(0)
})
