import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { FilterPanel, type PanelProps } from '@/components/filters/filter-panel'

it('draws the Filters button after the recent-game chips that load late', () => {
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
  let now = 1000
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  const props = (loaded: boolean): PanelProps => ({
    windows: loaded ? [{ value: 'all', label: 'All games', kind: 'all', count: 40 }] : [],
    window: 'all',
    defaultWindow: 'all',
    onWindow: vi.fn(),
    fields: [],
    unit: 'maps',
    onClear: vi.fn(),
    quick: true,
    loading: !loaded,
  })
  const { rerender } = render(<FilterPanel {...props(false)} />)
  expect(screen.queryByText('Filters (0)')).toBeNull()
  now += 400
  rerender(<FilterPanel {...props(true)} />)
  const d = (el: HTMLElement | null) => Number(el?.style.getPropertyValue('--d'))
  const quick = screen.getByText('All games').closest<HTMLElement>('.dot-in')
  const filters = screen.getByText('Filters (0)').closest('button')
  expect(d(filters)).toBeGreaterThan(d(quick))
})
