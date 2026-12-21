import { expect, it } from 'vitest'
import type { FiltersOut } from '@/api/generated'
import { resolveWindow, windowAnswer, windowChoices } from '@/components/filters/filter-derive'

const filters = (more: Partial<FiltersOut>) =>
  ({
    window: { key: 'all', kind: 'all' },
    games: 0,
    seasons: [],
    events: [],
    patches: [],
    ...more,
  }) as FiltersOut

it('resolveWindow starts on all games unless the page names a default', () => {
  expect(resolveWindow(undefined, undefined, undefined)).toEqual({
    defaultWindow: 'all',
    current: 'all',
    used: 'all',
  })
  expect(resolveWindow(undefined, undefined, '2026').current).toBe('2026')
  expect(resolveWindow({ window: 'patches-1-2' } as never, 'patches-1-2', undefined).used).toBe(
    'patches-1-2',
  )
})

it('windowChoices lists all games, then seasons, events and patches with their maps', () => {
  const f = filters({
    seasons: [{ value: '2026', maps: 20 }],
    events: [{ value: 'vct-emea-2026', maps: 8 }],
    patches: [{ value: 'patches-12.08-13.00', maps: 10 }],
  })
  expect(windowChoices(f).map((w) => [w.kind, w.value, w.count])).toEqual([
    ['all', 'all', undefined],
    ['season', '2026', 20],
    ['event', 'vct-emea-2026', 8],
    ['patch', 'patches-12.08-13.00', 10],
  ])
  expect(windowChoices(undefined)).toHaveLength(1)
})

it('windowAnswer reads the games of the window the answer was asked for', () => {
  const f = filters({ window: { key: '2026', kind: 'season' }, games: 40 })
  expect(windowAnswer(f, '2026')).toEqual({ value: '2026', games: 40 })
  expect(windowAnswer(f, 'nope')).toBeUndefined()
})
