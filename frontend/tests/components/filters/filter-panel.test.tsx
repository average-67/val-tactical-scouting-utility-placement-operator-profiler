import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { FilterPanel, type PanelProps } from '@/components/filters/filter-panel'

it('draws the Filters button first, before the window chips that load with it', () => {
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
  let now = 1000
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  const props = (loaded: boolean): PanelProps => ({
    windows: loaded
      ? [
          { value: 'all', label: 'All games', kind: 'all', count: 40 },
          { value: '2026', label: 'Season 2026', kind: 'season', count: 20 },
          { value: 'patches-1-2', label: 'Patch 1', kind: 'patch', count: 10 },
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
  const { rerender } = render(<FilterPanel {...props(false)} />)
  expect(screen.queryByRole('button', { name: 'Filters 0' })).toBeNull()
  now += 400
  rerender(<FilterPanel {...props(true)} />)
  const d = (el: HTMLElement | null) => Number(el?.style.getPropertyValue('--d'))
  const season = screen.getByText('Season: Any').closest<HTMLElement>('.dot-in')
  const filters = screen.getByRole('button', { name: 'Filters 0' })
  expect(d(filters)).toBeLessThan(d(season))
})
