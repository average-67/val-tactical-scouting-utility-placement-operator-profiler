import { expect, it, vi } from 'vitest'
import type { Field, PanelProps } from '@/components/filters/filter-panel'
import { compactCount, splitFields, windowCount } from '@/components/filters/filter-split'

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
    { value: 'patches-1-2', label: 'Patch 1', kind: 'patch', count: 10 },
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

it('splitFields pins required and map fields, rows hold required segmented ones', () => {
  const fields = [
    field('side', { required: true, segmented: true }),
    field('team', { required: true }),
    field('map', { values: ['bind'] }),
    field('agent', { values: ['jett', 'sage'] }),
    field('rank'),
  ]
  const s = splitFields(props({ window: '', fields }))
  expect(s.pinned.map((f) => f.key)).toEqual(['team', 'map'])
  expect(s.rows.map((f) => f.key)).toEqual(['side'])
  expect(s.optional.map((f) => f.key)).toEqual(['agent', 'rank'])
  expect(s.active.map((f) => f.key)).toEqual(['agent'])
  expect(s.count).toBe(2)
  expect(s.clearable).toBe(true)
  expect(splitFields(props({ window: '', fields })).clearable).toBe(true)
  expect(splitFields(props({ loading: true, fields })).clearable).toBe(false)
  expect(splitFields(props({ defaultWindow: 'all' })).clearable).toBe(false)
  expect(splitFields(props({ defaultWindow: 'last-10' })).clearable).toBe(true)
})

it('the phone count adds window changes and picked optional pinned fields, not required ones', () => {
  const pinned = [
    field('map', { values: ['ascent'] }),
    field('team', { values: ['c9'], required: true }),
    field('agent'),
  ]
  expect(compactCount(2, 1, pinned)).toBe(4)
  expect(compactCount(0, 0, [])).toBe(0)
})
