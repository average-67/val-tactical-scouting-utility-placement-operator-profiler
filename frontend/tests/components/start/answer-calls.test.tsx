import { expect, it } from 'vitest'
import type { Spot, SpotsOut } from '@/api/generated'
import { utilityCalls } from '@/components/start/answer-calls'
import { teamTarget } from '@/lib/nav/nav'

const spot = (ability: string, side: string, count: number, total: number) =>
  ({
    ability,
    side,
    agent: 'viper',
    callout: 'A Site',
    rounds: { count, total },
    league: { count: 1, total: 10 },
  }) as Spot

it('puts the most used spot first, once per ability, without thin ones', () => {
  const found = {
    grid: 20,
    metre: 0.0075,
    spots: [
      spot('snake-bite', 'attacker', 5, 20),
      spot('toxic-screen', 'attacker', 12, 20),
      spot('toxic-screen', 'defender', 18, 20),
      spot('poison-cloud', 'attacker', 3, 3),
    ],
  } as unknown as SpotsOut
  const show = (side?: Spot['side']) =>
    utilityCalls(found, 'haven', side, (ability) =>
      teamTarget('cloud9', 'utility', { ability }),
    ).map((c) => `${c.id} ${c.value}`)
  expect(show()).toEqual(['toxic-screen 90%', 'snake-bite 25%'])
  expect(show('attacker')).toEqual(['toxic-screen 60%', 'snake-bite 25%'])
})
