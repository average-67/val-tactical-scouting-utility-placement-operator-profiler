import { describe, expect, it } from 'vitest'
import type { Spot, StackedRow } from '@/api/generated'
import { MapSide } from '@/components/map/use-map-view'
import {
  cutWords,
  inBand,
  mapAside,
  pickSpots,
  pickStacks,
  Show,
  TimeBand,
} from '@/components/utility/utility-map'

const spot = (ability: string, count: number, median_s: number | null) =>
  ({ ability, median_s, side: 'defender', rounds: { count, total: 20 } }) as unknown as Spot

describe('inBand', () => {
  it('cuts by the median cast time and drops spots without one', () => {
    expect([5, 20, 39, 40].map((t) => inBand(spot('a', 1, t), TimeBand.mid))).toEqual([
      false,
      true,
      true,
      false,
    ])
    expect(inBand(spot('a', 1, 45), TimeBand.late)).toBe(true)
    expect(inBand(spot('a', 1, null), TimeBand.early)).toBe(false)
    expect(inBand(spot('a', 1, null), TimeBand.any)).toBe(true)
  })
})

describe('cutWords', () => {
  it('joins the filters a card ignores, only those that are on', () => {
    expect(cutWords(false, undefined, '')).toBeUndefined()
    expect(cutWords(false, 'whole team', undefined)).toBe('Whole team')
    expect(cutWords('all maps', 'both sides', 'whole team', 'every opponent')).toBe(
      'All maps, both sides, whole team, every opponent',
    )
  })
})

it('says whole team for the whole map card once the list no longer follows the player', () => {
  expect(mapAside(undefined, false, Show.heat)).toBeUndefined()
  expect(mapAside('both sides', true, Show.spots)).toBe('Tiles: both sides, whole team')
  expect(mapAside(undefined, true, Show.heat)).toBe('Whole team')
  expect(mapAside('both sides', true, Show.stacks)).toBe('Tiles: both sides. Whole team')
})

describe('pickSpots', () => {
  it('keeps the chosen abilities and time, most rounds first, up to the limit', () => {
    const spots = [spot('a', 5, 10), spot('b', 9, 10), spot('c', 12, 10), spot('a', 7, 50)]
    const out = pickSpots(spots, new Set(['a', 'b']), TimeBand.early, 2)
    expect(out.map((s) => s.rounds.count)).toEqual([9, 5])
  })
})

it('shows only the stacks of the utility that is picked', () => {
  const stack = (kind: string, ability: string) =>
    ({
      side: 'defender',
      area: 'A',
      kind,
      rounds: { count: 4, total: 20 },
      abilities: [ability],
    }) as StackedRow
  const rows = [stack('flash', 'curveball'), stack('smoke', 'dark_cover')]
  expect(pickStacks(rows, MapSide.both, new Set(['dark_cover'])).map((s) => s.kind)).toEqual([
    'smoke',
  ])
})
