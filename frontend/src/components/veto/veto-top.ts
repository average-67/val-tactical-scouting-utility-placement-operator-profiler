import type { Share, VetoMap } from '@/api/generated'
import { percentOf, solid } from '@/lib/stats/shapes'

export const often = (r: Share) => (percentOf(r) >= 50 ? 'Usually' : 'Most often')

export const top = (maps: VetoMap[], f: (m: VetoMap) => Share, min = 2) =>
  [...maps]
    .filter((m) => solid(f(m)) && f(m).count >= min)
    .sort((a, b) => f(b).count - f(a).count || percentOf(f(b)) - percentOf(f(a)))[0]
