import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { FilterPanel, type PanelProps } from '@/components/filters/filter-panel'

it('shows every field inline, with no Filters button', () => {
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
  const props = (loaded: boolean): PanelProps => ({
    windows: loaded
      ? [
          { value: 'all', label: 'All games', kind: 'all', count: 40 },
          { value: '2026', label: 'Season 2026', kind: 'season', count: 20 },
          { value: 'last-10', label: 'Last 10 maps', kind: 'last', count: 10 },
        ]
      : [],
    window: 'all',
    defaultWindow: 'all',
    onWindow: vi.fn(),
    fields: [
      {
        key: 'side',
        label: 'Side',
        any: 'Both',
        choices: [{ value: 'attacker', label: 'Attack' }],
        values: [],
        onChange: vi.fn(),
      },
    ],
    unit: 'maps',
    onClear: vi.fn(),
    loading: !loaded,
  })
  render(<FilterPanel {...props(true)} />)
  expect(screen.queryByRole('button', { name: /^Filters/ })).toBeNull()
  expect(screen.getByRole('button', { name: 'Season: Any' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Side: Both' })).toBeTruthy()
})
