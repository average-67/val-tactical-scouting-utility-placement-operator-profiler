import { expect, it, vi } from 'vitest'
import type { FiltersOut } from '@/api/generated'
import type { PanelProps } from '@/components/filters/filter-panel'
import { windowChoices } from '@/components/filters/window-choices'
import { windowFields } from '@/components/filters/window-fields'

const choice = (value: string, count: number) => ({
  value,
  label: value,
  count,
})

const open = (window: string) => {
  const p: PanelProps = {
    seasons: [choice('2026', 23), choice('2025', 5)],
    events: [choice('spring', 7), choice('summer', 6), choice('cup', 2)],
    patches: [choice('16.10', 8), choice('16.9', 8), choice('16.1', 3)],
    window,
    onWindow: vi.fn(),
    fields: [],
    unit: 'games',
    onClear: vi.fn(),
  }
  const fields = windowFields(p)
  const field = (key: string) => fields.find((f) => f.key === `window-${key}`)!
  const pick = (key: string, ...values: string[]) => {
    field(key).onChange(values)
    return vi.mocked(p.onWindow).mock.lastCall?.[0]
  }
  return { fields, field, pick }
}

it('chooses one season or event, or a few together', () => {
  const { pick } = open('all')
  expect(pick('season', '2026')).toBe('2026')
  expect(pick('event', 'summer', 'cup')).toBe('cup,summer')
  expect(open('cup,summer').field('event').values).toEqual(['summer', 'cup'])
})

it('goes back to every game when nothing or everything is chosen', () => {
  expect(open('2026').pick('season')).toBe('all')
  expect(open('2026').pick('season', '2026', '2025')).toBe('all')
})

it('starts a patch range at the chosen patch and ends it at the newest', () => {
  expect(open('all').pick('from', '16.9')).toBe('patches-16.9-16.10')
  expect(open('2026,spring').pick('from', '16.1')).toBe('2026,spring~patches-16.1-16.10')
})

it('offers only ends after the start, and moves the end when the start passes it', () => {
  const cut = open('2026~patches-16.1-16.9')
  expect(cut.field('to').choices.map((c) => c.value)).toEqual(['16.10', '16.9', '16.1'])
  expect(open('patches-16.9-16.10').field('to').choices).toHaveLength(2)
  expect(cut.pick('to', '16.1')).toBe('2026~patches-16.1-16.1')
  expect(cut.pick('from', '16.10')).toBe('2026~patches-16.10-16.10')
  expect(cut.pick('from')).toBe('2026')
  expect(cut.pick('season', '2025')).toBe('2025')
})

it('leaves out a list with nothing in it, and the end without a start', () => {
  expect(open('all').fields.map((f) => f.key)).toEqual([
    'window-season',
    'window-event',
    'window-from',
  ])
})

it('marks a season that has results only', () => {
  const f = {
    seasons: [
      { value: '2026', games: 20, detail: 0 },
      { value: '2025', games: 9, detail: 4 },
    ],
  } as unknown as FiltersOut
  const { seasons } = windowChoices(f)
  expect(seasons.map((c) => [c.label, c.count, !!c.hint])).toEqual([
    ['2026', 20, true],
    ['2025', 9, false],
  ])
})
