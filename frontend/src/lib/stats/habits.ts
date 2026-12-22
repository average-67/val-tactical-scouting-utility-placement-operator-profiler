import type { Habit, HabitKey } from '@/api/generated'
import { percentOf, solid } from '@/lib/stats/shapes'
import { sideWord } from '@/lib/text/format'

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

export const HELP: Record<HabitKey, string> = {
  pace: 'Rounds with the first kill in the first 20 s after the buy phase',
  trade: 'Their deaths avenged by a teammate within 5 s',
  operator_gun_buys: 'Half and full buys where they held an Operator',
  post_plant: 'Rounds won after the plant, on attack',
  spacing: 'Attackers far from the group when the spike goes down',
  pistol: 'First round of each half',
  utility_5: 'Share of their casts in the first 5 s after the buy phase',
  light_buy: 'Rounds after a lost pistol bought light, with 4,000 credits or more',
  comp: 'The five agents they field most on this map',
}

// what a habit's share counts, where it is not rounds
export const habitUnit = (k: HabitKey) =>
  k === 'trade' ? 'deaths' : k === 'spacing' ? 'attackers' : k === 'utility_5' ? 'casts' : 'rounds'

// a habit in words: more than the league, then less
export const SAID: Partial<Record<HabitKey, readonly [string, string]>> = {
  pace: ['More early first kills', 'Fewer early first kills'],
  operator_gun_buys: ['More buys with an Operator', 'Fewer buys with an Operator'],
  post_plant: ['More rounds won after the plant', 'Fewer rounds won after the plant'],
  spacing: ['More spread out at the plant', 'Fewer spread out at the plant'],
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

const GAP = 3 // points from the league before a habit is worth a line of its own

// The habits that differ from the league, as sentences, the furthest first.
export const outstanding = (rows: Habit[]) =>
  rows
    .flatMap((h) => {
      const said = SAID[h.key]
      if (!said || !h.league || !solid(h.rate) || !solid(h.league)) return []
      const gap = percentOf(h.rate) - percentOf(h.league)
      if (Math.abs(gap) < GAP) return []
      const side = h.side && h.key === 'pace' ? ` on ${sideWord(h.side)}` : ''
      return [{ h, gap, text: `${said[gap > 0 ? 0 : 1]}${side}` }]
    })
    .sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap))
