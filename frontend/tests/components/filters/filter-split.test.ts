import { expect, it, vi } from 'vitest'
import type { Field, PanelProps } from '@/components/filters/filter-panel'
import { listed, namesOf, windowCount } from '@/components/filters/filter-split'

const field = (key: string, more: Partial<Field> = {}): Field => ({
  key,
  label: key,
  choices: [],
  values: [],
  onChange: vi.fn(),
  any: 'Any',
  ...more,
})

const props = (more: Partial<PanelProps> = {}): PanelProps => ({
  windows: [
    { value: 'all', label: 'All games', kind: 'all', count: 40 },
    { value: 'patches-1-2', label: 'Patch 1', kind: 'event', count: 10 },
  ],
  window: 'all',
  onWindow: vi.fn(),
  fields: [],
  unit: 'maps',
  onClear: vi.fn(),
  ...more,
})

it('windowCount names the window and the cut when the total differs', () => {
  expect(windowCount(props())).toEqual({ winCount: 40, winText: 'All games, 40 maps' })
  expect(windowCount(props({ total: 12 }))).toEqual({
    winCount: 40,
    winText: 'All games, 12 of 40 maps',
  })
  expect(windowCount(props({ window: 'x', windows: [] }))).toEqual({
    winCount: undefined,
    winText: 'X',
  })
  expect(windowCount(props({ answer: { value: 'patches-1-2', games: 7 } })).winText).toBe(
    'Patch 1, 7 maps',
  )
})

it('namesOf calls a whole row by its name, and any other choice by its own', () => {
  const choices = [
    { value: 'whole', label: 'All', whole: true },
    { value: 'jett', label: 'Jett' },
    { value: 'raze', label: 'Raze' },
  ]
  const row = (values: string[]) =>
    namesOf(field('duelist', { label: 'Duelists', choices, values }))
  expect(row([])).toEqual([])
  expect(row(['raze'])).toEqual(['Raze'])
  expect(row(['whole', 'jett', 'raze'])).toEqual(['Duelists'])
  expect(row(['gone'])).toEqual(['gone'])
})

it('listed names three choices, and counts the ones after two when there are more', () => {
  expect(listed([], 'Everyone')).toBe('Everyone')
  expect(listed(['a', 'b', 'c'], 'Everyone')).toBe('a, b, c')
  expect(listed(['a', 'b', 'c', 'd', 'e'], 'Everyone')).toBe('a, b +3')
})
