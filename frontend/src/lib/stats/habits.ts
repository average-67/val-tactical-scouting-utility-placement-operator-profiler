import type { HabitKey, Share } from '@/api/generated'
import { percentOf, solid } from '@/lib/stats/shapes'

export const LABEL: Record<HabitKey, string> = {
  pace: 'Early first kill',
  trade: 'Deaths traded within 5 s',
  operator_gun_buys: 'Gun-buy rounds with an Operator',
  post_plant: 'Post-plant rounds won',
  spacing: 'Attackers spread out at the plant',
  pistol: 'Pistol rounds won',
  utility_5: 'Utility cast in the first 5 s',
  light_buy: 'Light buy after a lost pistol',
  comp: 'Top agent comp',
}

export const SHORT: Record<HabitKey, string> = {
  pace: 'Early first kill',
  trade: 'Deaths traded',
  operator_gun_buys: 'Operator rounds',
  post_plant: 'Post-plant won',
  spacing: 'Spread at plant',
  pistol: 'Pistol won',
  utility_5: 'Early utility',
  light_buy: 'Light buy',
  comp: 'Top comp',
}

// Points apart before two solid shares are called different; the API carries no interval any more.
const APART_POINTS = 10

export function apart(a: Share, b: Share): 1 | 0 | -1 {
  if (!solid(a) || !solid(b)) return 0
  const gap = percentOf(a) - percentOf(b)
  return gap >= APART_POINTS ? 1 : gap <= -APART_POINTS ? -1 : 0
}
