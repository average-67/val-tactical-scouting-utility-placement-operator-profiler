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

it('resolveWindow falls back from page default to the served default to scope', () => {
  const f = filters({ window: { key: 'patches-1-2', kind: 'range' } })
  expect(resolveWindow(f, undefined, undefined, 'all')).toEqual({
    defaultWindow: 'all',
    current: 'all',
    used: 'all',
  })
  expect(resolveWindow(f, undefined, undefined, undefined).current).toBe('patches-1-2')
  expect(resolveWindow(undefined, undefined, undefined, undefined).current).toBe('')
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
