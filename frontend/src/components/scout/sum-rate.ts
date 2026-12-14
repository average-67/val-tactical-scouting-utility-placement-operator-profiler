import type { Rate, Unit } from '@/api/generated'
import { makeRate } from '@/lib/rate'

/** A rate built from sums of other rates; the privacy floor was applied to the parts. */
export const sumRate = (parts: Rate[], unit: Unit): Rate => {
  const [x, n] = parts.filter((p) => !p.hidden).reduce(([a, b], p) => [a + p.x, b + p.n], [0, 0])
  return makeRate(x, n, unit)
}
