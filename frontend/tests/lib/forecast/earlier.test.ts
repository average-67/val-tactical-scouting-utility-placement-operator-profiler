import { expect, it } from 'vitest'
import type { HistorySeries, HistoryVeto } from '@/api/generated'
import { earlier } from '@/lib/forecast/earlier'

const series = (key: string, ...steps: string[]) =>
  ({
    key,
    veto: steps.map((s) => {
      const [who, kind, map] = s.split(' ')
      return { who, kind, map } as HistoryVeto
    }),
  }) as HistorySeries

const matches = [
  series('new', 'team ban haven'),
  series('now', 'team ban haven', 'team pick lotus'),
  series('b', 'team ban ascent', 'opponent ban haven', 'team ban haven', 'team pick lotus'),
  series('no veto'),
  series('a', 'team ban haven', 'team pick bind', 'both decider split'),
]

it('counts only series before this one with a recorded veto, and only a first ban', () => {
  const step = { kind: 'ban' as const, played: ['haven'], shown: ['ascent'] }
  expect(earlier(matches, 'now', step, 'G2')).toBe(
    'G2 had banned Haven first in 1/2 earlier series, Ascent in 1/2.',
  )
})

it('leaves our map out when it was the one taken', () => {
  const step = { kind: 'pick' as const, played: ['lotus'], shown: ['lotus'] }
  expect(earlier(matches, 'now', step, 'G2')).toBe('G2 had picked Lotus in 1/2 earlier series.')
})

it('says nothing without an earlier series', () => {
  const step = { kind: 'ban' as const, played: ['haven'], shown: [] }
  expect(earlier(matches, 'a', step, 'G2')).toBeUndefined()
  expect(earlier(matches, 'unknown', step, 'G2')).toBeUndefined()
})
