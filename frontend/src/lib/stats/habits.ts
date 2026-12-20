import type { HabitKey } from '@/api/generated'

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
