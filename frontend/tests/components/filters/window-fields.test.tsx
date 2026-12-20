import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { PanelProps } from '@/components/filters/filter-panel'
import { WindowChips } from '@/components/filters/window-fields'
import { windowFields } from '@/components/filters/window-parts'

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
}
Element.prototype.scrollIntoView ??= () => {}

const props = (window: string): PanelProps => ({
  windows: [
    { value: 'all', label: 'All games', kind: 'all', count: 40 },
    { value: '2026', label: 'Season 2026', kind: 'season', count: 20 },
    { value: 'vct-emea-2026', label: 'VCT EMEA 2026', kind: 'event', count: 8 },
    { value: 'patches-12.08-13.00', label: 'Patches 12.08–13.00', kind: 'patch', count: 10 },
  ],
  window,
  defaultWindow: 'patches-12.08-13.00',
  onWindow: vi.fn(),
  fields: [],
  unit: 'maps',
  onClear: vi.fn(),
})

const chips = (p: PanelProps) =>
  render(
    <ul>
      <WindowChips p={p} />
    </ul>,
  )

it('offers no reset while the window is the page default', () => {
  chips(props('patches-12.08-13.00'))
  expect(
    screen.getByRole('button', { name: /^Edit patches: Patches: Patches 12\.08/ }),
  ).toBeTruthy()
  expect(screen.queryAllByRole('button', { name: /^Reset/ })).toHaveLength(0)
})

it('keeps event out of the chips and in the filters panel', () => {
  const p = props('patches-12.08-13.00')
  chips(p)
  expect(screen.queryByRole('button', { name: /^Edit event:/ })).toBeNull()
  expect(windowFields(p).map((f) => f.label)).toEqual(['Event'])
})

it('resets a chosen season to the page default', () => {
  const p = props('2026')
  chips(p)
  fireEvent.click(screen.getByRole('button', { name: 'Reset season' }))
  expect(p.onWindow).toHaveBeenLastCalledWith('patches-12.08-13.00')
})
