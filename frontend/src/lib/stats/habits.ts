import type { HabitKey, Rate, Side, TestNote } from '@/api/generated'
import { solid } from '@/lib/stats/rate'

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

export function apart(a: Rate, b: Rate): 1 | 0 | -1 {
  if (
    !solid(a) ||
    !solid(b) ||
    a.low === null ||
    a.high === null ||
    b.low === null ||
    b.high === null
  )
    return 0
  return a.low > b.high ? 1 : a.high < b.low ? -1 : 0
}

export type HabitNote = TestNote & { habit: HabitKey; side: Side | null }

export function habitNotes(tests: TestNote[] | undefined): HabitNote[] {
  return (tests ?? []).flatMap((t) => {
    const [head, habit, side] = t.key.split('.')
    return head === 'habit' && habit in LABEL
      ? [{ ...t, habit: habit as HabitKey, side: (side as Side | undefined) ?? null }]
      : []
  })
}
