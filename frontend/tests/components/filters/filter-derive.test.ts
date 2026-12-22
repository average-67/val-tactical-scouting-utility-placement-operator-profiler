import { expect, it } from 'vitest'
import type { FiltersOut } from '@/api/generated'
import { patchChoices, windowAnswer, windowChoices } from '@/components/filters/filter-derive'

const filters = (more: Partial<FiltersOut>) =>
  ({
    window: { key: 'all', kind: 'all' },
    games: 0,
    seasons: [],
    events: [],
    patches: [],
    ranges: [],
    ...more,
  }) as FiltersOut

it('windowChoices lists all games, then seasons and events with their maps', () => {
  const f = filters({
    seasons: [{ value: '2026', games: 20 }],
    events: [{ value: 'vct-emea-2026', games: 8 }],
    patches: [
      { value: '12.08', games: 4 },
      { value: '12.11', games: 6 },
      { value: '13.00', games: 3 },
    ],
  })
  expect(windowChoices(f).map((w) => [w.kind, w.value, w.count])).toEqual([
    ['all', 'all', undefined],
    ['season', '2026', 20],
    ['event', 'vct-emea-2026', 8],
  ])
  expect(patchChoices(f).map((c) => [c.value, c.count])).toEqual([
    ['12.08', 4],
    ['12.11', 6],
    ['13.00', 3],
  ])
  expect(windowChoices(undefined)).toHaveLength(1)
})

it('windowAnswer reads the games of the window the answer was asked for', () => {
  const f = filters({ window: { key: '2026', kind: 'season' }, games: 40 })
  expect(windowAnswer(f, '2026')).toEqual({ value: '2026', games: 40 })
  expect(windowAnswer(f, 'nope')).toBeUndefined()
})
