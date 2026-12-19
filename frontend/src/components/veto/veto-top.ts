import type { Rate, VetoMap } from '@/api/generated'
import { percent, solid } from '@/lib/stats/rate'

export const often = (r: Rate) => (percent(r) >= 50 ? 'Usually' : 'Most often')

export const top = (maps: VetoMap[], f: (m: VetoMap) => Rate, min = 2) =>
  [...maps]
    .filter((m) => solid(f(m)) && f(m).x >= min)
    .sort((a, b) => f(b).x - f(a).x || percent(f(b)) - percent(f(a)))[0]
