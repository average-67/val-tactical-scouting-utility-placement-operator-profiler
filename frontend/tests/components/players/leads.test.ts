import { expect, it } from 'vitest'
import { totalsOf } from '../../helpers/totals'
import { type Fought, styles } from '@/components/players/fights/fights-data'

const share = (count: number, total = 100) => ({ count, total })
const player = (name: string, maps: number, kills: number) =>
  ({
    name,
    guns: [],
    maps: [],
    totals: totalsOf({ maps, kills, deaths: 10 }),
    fights: {
      kills,
      deaths: 10,
      rounds: 100,
      first_kills: share(kills),
      clutches: share(0, 0),
      survived: share(1),
    },
  }) as unknown as Fought

const leader = (players: Fought[]) =>
  [...styles(players)].find(([, s]) => s.some((x) => x.key === 'lead'))?.[0]

it('does not name a player with under 8 maps as leading the team', () => {
  expect(leader([player('sub', 2, 40), player('main', 20, 15)])).toBe('main')
  expect(leader([player('sub', 2, 40)])).toBeUndefined()
})
