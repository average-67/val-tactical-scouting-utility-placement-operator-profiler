import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { PanelProps } from '@/components/filters/filter-panel'
import { WindowFields } from '@/components/filters/window-fields'

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
}
Element.prototype.scrollIntoView ??= () => {}

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
}
Element.prototype.scrollIntoView ??= () => {}

const props = (more: Partial<PanelProps>): PanelProps => ({
  windows: [
    { value: 'all', label: 'All games', kind: 'all', count: 40 },
    {
      value: 'last-10',
      label: 'Last 10',
      kind: 'last',
      count: 10,
      off: 'No games for this team on Bind in Last 10',
    },
  ],
  window: 'all',
  onWindow: vi.fn(),
  fields: [],
  unit: 'maps',
  onClear: vi.fn(),
  ...more,
})

it('keeps the reason a recent window already carries when the panel has none of its own', () => {
  render(<WindowFields p={props({})} />)
  const chip = screen.getByRole('button', { name: /^Last 10/ })
  expect(chip.getAttribute('aria-disabled')).toBe('true')
  const why = document.getElementById(chip.getAttribute('aria-describedby') ?? '')
  expect(why?.textContent).toContain('No games for this team on Bind in Last 10')
})

it('says the unit of the page in the default note', () => {
  render(
    <WindowFields
      p={props({ defaultWindow: 'all', patches: [{ value: '11.00', label: '11.00' }] })}
    />,
  )
  expect(screen.getByText('Default: the latest patch with enough maps')).toBeTruthy()
})

it('names one map in the privacy reason, not the plural', () => {
  render(
    <WindowFields
      p={props({
        window: 'patches-10.00-10.00',
        patches: [
          { value: '10.00', label: '10.00' },
          { value: '11.00', label: '11.00' },
        ],
        hidden: { 'patches-10.00-11.00': 3 },
      })}
    />,
  )
  fireEvent.click(screen.getByRole('button', { name: /^to/i }))
  expect(
    screen.getByText('Not shown: 3 maps, too close to another count to keep a single map private'),
  ).toBeTruthy()
})
