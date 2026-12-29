import { describe, expect, it } from 'vitest'
import type { Money, MoneyLeague } from '@/api/generated'
import {
  MoneyKind,
  amountText,
  gapAt,
  gapText,
  isThin,
  moneyAnswer,
  moneyCaption,
  roundTip,
  widestGap,
} from '@/components/economy/money-data'

const credits = (middle: number | null, ...by_round: (number | null)[]) => ({ by_round, middle })
const team = (over: Partial<Money> = {}) =>
  ({
    maps: 45,
    rounds: 623,
    maps_by_round: Array(12).fill(45),
    gear: credits(21_540),
    left: credits(8_900),
    leagues: [],
    ...over,
  }) as Money
const league = (over: Partial<MoneyLeague> = {}) =>
  ({
    name: null,
    maps: 1938,
    gear: { ...credits(23_660), clear: true },
    left: { ...credits(10_100), clear: true },
    ...over,
  }) as MoneyLeague

describe('moneyAnswer', () => {
  it('says how far their gear is from the league, with the sample', () => {
    expect(moneyAnswer(team(), league(), MoneyKind.gear)).toEqual({
      lead: 'In rounds 4 to 11 of a half their gear is worth 2,200 credits less than in the league.',
      sub: '45 maps, 623 rounds, the league 1938 maps',
    })
    const own = league({ name: 'VCT Americas', gear: { ...credits(20_000), clear: true } })
    expect(moneyAnswer(team(), own, MoneyKind.gear).lead).toBe(
      'In rounds 4 to 11 of a half their gear is worth 1,500 credits more than in VCT Americas.',
    )
  })
  it('names the side and the map it speaks about', () => {
    const lead = (side: Money['side'], map?: string) =>
      moneyAnswer(team({ side }), league(), MoneyKind.gear, map).lead
    expect(lead('defender', 'lotus')).toBe(
      'In rounds 4 to 11 of their defence half on Lotus their gear is worth 2,200 credits less than in the league.',
    )
    expect(lead('attacker')).toMatch(/^In rounds 4 to 11 of their attack half their gear /)
    expect(lead(null, 'lotus')).toMatch(/^In rounds 4 to 11 of a half on Lotus their gear /)
  })
  it('counts the credits left in its own words', () => {
    expect(moneyAnswer(team(), league(), MoneyKind.left).lead).toBe(
      'In rounds 4 to 11 of a half they have 1,200 fewer credits left than the league.',
    )
    const rich = team({ left: credits(12_000) })
    expect(moneyAnswer(rich, league(), MoneyKind.left).lead).toBe(
      'In rounds 4 to 11 of a half they have 1,900 more credits left than the league.',
    )
  })
  it('claims no gap that can be chance or that rounds to nothing', () => {
    const chance = league({ gear: { ...credits(23_660), clear: false } })
    const none = league({ gear: { ...credits(21_520), clear: true } })
    for (const rest of [chance, none])
      expect(moneyAnswer(team(), rest, MoneyKind.gear)).toEqual({
        lead: 'In rounds 4 to 11 of a half there is no clear gap to the league.',
        sub: '45 maps, 623 rounds, the league 1938 maps',
      })
  })
  it('compares nothing on fewer than 8 maps of either side', () => {
    expect(moneyAnswer(team({ maps: 1 }), league(), MoneyKind.gear)).toEqual({
      lead: 'Only 1 map here: too few to compare.',
    })
    expect(moneyAnswer(team(), league({ name: 'VCT Americas', maps: 3 }), MoneyKind.gear)).toEqual({
      lead: 'Only 3 maps of VCT Americas here: too few to compare.',
    })
  })
})

describe('moneyCaption', () => {
  it('names the average of both, and leaves out what was not played', () => {
    expect(moneyCaption(team(), league(), MoneyKind.gear)).toBe(
      'Rounds 4 to 11: 21,500, the league 23,700',
    )
    expect(moneyCaption(team(), league({ name: 'VCT Americas' }), MoneyKind.left)).toBe(
      'Rounds 4 to 11: 8,900, VCT Americas 10,100',
    )
    const none = team({ gear: credits(null) })
    expect(moneyCaption(none, league(), MoneyKind.gear)).toBe(
      'Rounds 4 to 11: not played, the league 23,700',
    )
    const bare = league({ gear: { ...credits(null), clear: false } })
    expect(moneyCaption(team(), bare, MoneyKind.gear)).toBe('Rounds 4 to 11: 21,500')
  })
})

describe('roundTip', () => {
  const by = (mine: number | null, rest: number | null, maps = 45, theirs = 1938) =>
    [
      team({
        gear: credits(null, mine),
        left: credits(null, mine),
        maps_by_round: [maps],
      }),
      league({
        maps: theirs,
        gear: { ...credits(null, rest), clear: false },
        left: { ...credits(null, rest), clear: false },
      }),
    ] as const

  it('says the number of a round, its gap as printed, and its maps', () => {
    expect(roundTip(...by(21_549, 23_651), MoneyKind.gear, 0)).toBe(
      'Round 1: gear worth 21,500 credits\n2,200 less than the league (23,700)\n45 maps, the league 1938 maps',
    )
    expect(roundTip(...by(12_249, 10_151), MoneyKind.left, 0)).toBe(
      'Round 1: 12,200 credits left\n2,000 more than the league (10,200)\n45 maps, the league 1938 maps',
    )
    expect(roundTip(...by(20_049, 19_951), MoneyKind.gear, 0)).toContain(
      '\nSame as the league (20,000)\n',
    )
  })
  it('compares nothing on fewer than 8 maps of either side', () => {
    expect(roundTip(...by(21_500, 23_700, 1), MoneyKind.gear, 0)).toBe(
      'Round 1: gear worth 21,500 credits\nThe league: 23,700\n1 map, few games, the league 1938 maps',
    )
    expect(roundTip(...by(21_500, 23_700, 45, 7), MoneyKind.gear, 0)).toBe(
      'Round 1: gear worth 21,500 credits\nThe league: 23,700\n45 maps, the league 7 maps',
    )
  })
  it('says when one of them has no such round', () => {
    expect(roundTip(...by(null, 23_700, 0), MoneyKind.gear, 0)).toBe(
      'Round 1: not played\nThe league: 23,700, 1938 maps',
    )
    expect(roundTip(...by(21_500, null), MoneyKind.gear, 0)).toBe(
      'Round 1: gear worth 21,500 credits\n45 maps',
    )
  })
})

describe('gapAt', () => {
  const rest = league({ gear: { ...credits(null, 22_811, 20_000, null), clear: false } })

  it('takes the gap between the amounts a coach reads', () => {
    const mine = team({ gear: credits(null, 20_128, null, 20_000) })
    const at = (round: number) => gapAt(mine, rest, MoneyKind.gear, round)
    expect([0, 1, 2].map(at)).toEqual([-2_700, null, null])
  })
  it('is written short, with its sign', () => {
    expect([-2_700, 1_000, 0].map(gapText)).toEqual(['-2.7k', '+1.0k', '0'])
    expect([20_128, 11_955, 240].map(amountText)).toEqual(['20.1k', '12.0k', '0.2k'])
  })
})

describe('widestGap', () => {
  const round = (gap: number | null, thin = false) => ({ gap, thin })

  it('finds the round furthest from the league, above or below it', () => {
    expect(widestGap([round(100), round(-2_700), round(2_000)])).toBe(1)
  })
  it('passes over rounds on few maps or not played, and finds none in a flat line', () => {
    expect(widestGap([round(100), round(-2_700, true), round(null)])).toBe(0)
    expect(widestGap([round(0), round(null)])).toBe(-1)
  })
})

it('calls a round thin under 8 maps of either side', () => {
  const played = team({ maps_by_round: [8, 7] })
  expect([0, 1].map((round) => isThin(played, league(), round))).toEqual([false, true])
  expect(isThin(played, league({ maps: 7 }), 0)).toBe(true)
})
