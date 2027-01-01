import type { Totals } from '@/api/generated'

const ROUNDS = 100

export const totalsOf = (found: Partial<Totals> = {}): Totals => ({
  maps: 10,
  kills: 100,
  deaths: 100,
  assists: 50,
  orbs: 0,
  rounds: ROUNDS,
  survived: { count: 30, total: ROUNDS },
  multikills: [2, 3, 4, 5].map((kills) => ({ kills, rounds: { count: 0, total: ROUNDS } })),
  plants: { count: 0, total: 50 },
  defuses: { count: 0, total: 50 },
  ...found,
})
