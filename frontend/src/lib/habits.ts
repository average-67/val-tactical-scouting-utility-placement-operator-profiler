import type { HabitKey, Rate } from '@/api/generated'
import { solid } from '@/lib/rate'

export const LABEL: Record<HabitKey, string> = {
  pace: 'Early first kill',
  trade: 'Deaths traded within 5 s',
  operator: 'Gun rounds with an Operator',
  post_plant: 'Post-plant rounds won',
  spacing: 'Attackers spread out at the plant',
  pistol: 'Pistol rounds won',
  comp: 'Top agent comp',
}

/** Short names for bar labels. */
export const SHORT: Record<HabitKey, string> = {
  pace: 'Early first kill',
  trade: 'Deaths traded',
  operator: 'Operator rounds',
  post_plant: 'Post-plant won',
  spacing: 'Spread at plant',
  pistol: 'Pistol won',
  comp: 'Top comp',
}

/** Clearly above (1) or below (-1) the other rate: Wilson ranges do not overlap. */
export function apart(a: Rate, b: Rate): 1 | 0 | -1 {
  if (!solid(a) || !solid(b) || a.low === null || a.high === null || b.low === null || b.high === null) return 0
  return a.low > b.high ? 1 : a.high < b.low ? -1 : 0
}

