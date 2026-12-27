import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { type Field, FilterPanel, type PanelProps } from '@/components/filters/filter-panel'

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
}

const screenIs = (narrow: boolean) =>
  vi.stubGlobal('matchMedia', () => ({
    matches: narrow,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))

beforeEach(() => {
  screenIs(false)
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
})

const field = (key: string, more: Partial<Field> = {}): Field => ({
  key,
  label: key,
  any: 'Any',
  choices: [],
  values: [],
  onChange: vi.fn(),
  ...more,
})

const side = (more: Partial<Field> = {}) =>
  field('side', {
    label: 'Side',
    any: 'Both sides',
    segmented: true,
    choices: [
      { value: 'one', label: 'One' },
      { value: 'two', label: 'Two' },
    ],
    ...more,
  })

const people = (values: string[]) =>
  field('player', {
    label: 'Players',
    any: 'Everyone',
    multi: true,
    segmented: true,
    group: 'who',
    choices: ['OXY', 'neT'].map((value) => ({ value, label: value })),
    values,
  })

const props = (more: Partial<PanelProps> = {}): PanelProps => ({
  windows: [
    { value: 'all', label: 'All games', kind: 'all', count: 40 },
    { value: '2026', label: 'Season 2026', kind: 'season', count: 20 },
  ],
  window: 'all',
  onWindow: vi.fn(),
  fields: [],
  unit: 'games',
  onClear: vi.fn(),
  ...more,
})

const names = () =>
  within(screen.getByRole('list', { name: 'Active filters' }))
    .getAllByRole('button')
    .map((b) => b.getAttribute('aria-label') ?? b.textContent)

it('puts the games in one button, the people in one, and the side in an open switch', () => {
  render(<FilterPanel {...props({ fields: [side(), people([])] })} />)
  expect(names()).toEqual([
    'Edit games: All games',
    'Edit who: Everyone',
    'Both sides',
    'One',
    'Two',
  ])
  expect(screen.queryByRole('button', { name: 'Clear all' })).toBeNull()
})

it('names what is chosen, and gives each button its own reset', () => {
  const p = props({
    window: '2026',
    fields: [
      field('game', { group: 'games', choices: [{ value: '2', label: 'Game 2' }], values: ['2'] }),
      people(['OXY', 'neT']),
    ],
  })
  render(<FilterPanel {...p} />)
  expect(names()).toEqual([
    'Edit games: Season 2026, Game 2',
    'Reset games',
    'Edit who: OXY, neT',
    'Reset who',
  ])
  fireEvent.click(screen.getByRole('button', { name: 'Reset games' }))
  expect(p.onClear).toHaveBeenLastCalledWith('games')
  fireEvent.click(screen.getByRole('button', { name: 'Reset who' }))
  expect(p.onClear).toHaveBeenLastCalledWith('who')
})

it('adds and drops people one press at a time', () => {
  const who = people(['OXY'])
  render(<FilterPanel {...props({ fields: [who] })} />)
  fireEvent.click(screen.getByRole('button', { name: 'Edit who: OXY' }))
  fireEvent.click(screen.getByRole('button', { name: 'neT' }))
  expect(who.onChange).toHaveBeenLastCalledWith(['OXY', 'neT'])
  fireEvent.click(screen.getByRole('button', { name: 'OXY' }))
  expect(who.onChange).toHaveBeenLastCalledWith([])
})

it('switches the side, and back to both', () => {
  const f = side({ values: ['one'] })
  render(<FilterPanel {...props({ fields: [f] })} />)
  fireEvent.click(screen.getByRole('button', { name: 'Two' }))
  expect(f.onChange).toHaveBeenLastCalledWith(['two'])
  fireEvent.click(screen.getByRole('button', { name: 'Both sides' }))
  expect(f.onChange).toHaveBeenLastCalledWith([])
})

it('shows no games button on a page without a window, and nothing while it loads', () => {
  const { rerender } = render(<FilterPanel {...props({ window: '', fields: [side()] })} />)
  expect(names()).toEqual(['Both sides', 'One', 'Two'])
  rerender(<FilterPanel {...props({ fields: [side()], loading: true })} />)
  expect(screen.queryByRole('list', { name: 'Active filters' })).toBeNull()
})

it('keeps one button on a phone, with the number of choices made', () => {
  screenIs(true)
  render(
    <FilterPanel {...props({ window: '2026', fields: [side({ values: ['one'] }), people([])] })} />,
  )
  expect(screen.getByRole('button', { name: 'Filters 2' })).toBeTruthy()
  expect(screen.queryByRole('list', { name: 'Active filters' })).toBeNull()
})
