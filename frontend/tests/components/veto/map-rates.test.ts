import { expect, it } from 'vitest'
import type { VetoMap } from '@/api/generated'
import { mostOften } from '@/components/veto/map-rates'

const map = (bans: number, picks: number, decider: number) => {
  const of = (count: number) => ({ count, total: 20 })
  return {
    map: 'bind',
    bans: of(bans),
    first_bans: of(0),
    picks: of(picks),
    decider: of(decider),
  } satisfies VetoMap
}

it('lists the maps they act on most first, then the most banned', () => {
  const [low, tieBan, tiePick] = [map(1, 0, 0), map(5, 1, 0), map(1, 5, 0)]
  expect(mostOften([low, tiePick, tieBan])).toEqual([tieBan, tiePick, low])
})
