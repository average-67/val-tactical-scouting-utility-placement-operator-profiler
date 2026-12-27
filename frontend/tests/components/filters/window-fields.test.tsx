import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { PanelProps } from '@/components/filters/filter-panel'
import { WindowControls } from '@/components/filters/window-fields'
import { windowNames, windowParts } from '@/components/filters/window-parts'

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
}
Element.prototype.scrollIntoView ??= () => {}

const patch = (value: string, count: number) => ({ value, label: value, count })
const event = (value: string, label: string, count: number) =>
  ({ value, label, count, kind: 'event' }) as const

// one season: spring, summer and autumn follow each other; the cup shares its patch with summer
const props = (window: string): PanelProps => ({
  windows: [
    { value: 'all', label: 'All games', kind: 'all' },
    { value: '2025', label: 'Season 2025', kind: 'season', count: 5 },
    { value: '2026', label: 'Season 2026', kind: 'season', count: 23 },
    event('spring', 'Spring', 7),
    event('summer', 'Summer', 6),
    event('cup', 'Cup', 2),
    event('autumn', 'Autumn', 8),
  ],
  patches: [
    patch('15.1', 5),
    patch('16.1', 3),
    patch('16.2', 4),
    patch('16.3', 8),
    patch('16.4', 8),
  ],
  ranges: [
    '2025~patches-15.1-15.1',
    '2026~patches-16.1-16.4',
    'spring~patches-16.1-16.2',
    'summer~patches-16.3-16.3',
    'cup~patches-16.3-16.3',
    'autumn~patches-16.4-16.4',
    'patches-15.1-16.4',
    'patches-16.1-16.2',
    'patches-16.1-16.3',
    'patches-16.2-16.3',
    'patches-16.3-16.3',
  ],
  window,
  onWindow: vi.fn(),
  fields: [],
  unit: 'games',
  onClear: vi.fn(),
})

it('names what is chosen, and nothing when every game counts', () => {
  expect(windowNames(props('all'))).toEqual([])
  expect(windowNames(props('spring'))).toEqual(['Spring'])
  expect(windowNames(props('spring~patches-16.1-16.2'))).toEqual(['Spring', 'Patch 16.1–16.2'])
  expect(windowNames(props('patches-16.3-16.3'))).toEqual(['Patch 16.3'])
})

it('names the seasons, not the patches that hold them', () => {
  expect(windowNames(props('patches-15.1-16.4'))).toEqual(['Season 2025', 'Season 2026'])
})

it('picks a season with one press', () => {
  const p = props('all')
  render(<WindowControls p={p} />)
  fireEvent.click(screen.getByRole('button', { name: /^Season 2026/ }))
  expect(p.onWindow).toHaveBeenLastCalledWith('2026')
})

it('drops the event and keeps the patches when the result is served', () => {
  const p = props('spring~patches-16.1-16.2')
  windowParts(p).event.onChange([])
  expect(p.onWindow).toHaveBeenLastCalledWith('patches-16.1-16.2')
  windowParts(p).from.onChange([])
  expect(p.onWindow).toHaveBeenLastCalledWith('spring')
})

it('starts a patch range at the first end the API serves, and offers only served ends', () => {
  const p = props('all')
  windowParts(p).from.onChange(['16.1'])
  expect(p.onWindow).toHaveBeenLastCalledWith('patches-16.1-16.2')
  const { to } = windowParts(props('patches-16.1-16.2'))
  expect(to.choices.filter((c) => !c.off).map((c) => c.value)).toEqual(['16.2', '16.3'])
})

it('reads several seasons as one choice when a patch range holds exactly their games', () => {
  const p = props('2026')
  windowParts(p).season.onChange(['2026', '2025'])
  expect(p.onWindow).toHaveBeenLastCalledWith('patches-15.1-16.4')
  expect(windowParts(props('patches-15.1-16.4')).season.values).toEqual(['2025', '2026'])
})

it('never joins events when the range would hold other games', () => {
  const p = props('spring')
  const { event: f } = windowParts(p)
  const note = (v: string) => f.choices.find((c) => c.value === v)?.note
  expect([note('summer'), note('autumn'), note('spring')]).toEqual([
    '6, on its own',
    '8, on its own',
    undefined,
  ])
  f.onChange(['spring', 'summer'])
  expect(p.onWindow).toHaveBeenLastCalledWith('summer')
})
