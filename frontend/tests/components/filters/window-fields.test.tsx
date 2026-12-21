import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { PanelProps } from '@/components/filters/filter-panel'
import { WindowChips } from '@/components/filters/window-fields'
import { windowParts } from '@/components/filters/window-parts'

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
    { value: 'patches-12.08-12.08', label: 'Patch 12.08', kind: 'patch', count: 4 },
    { value: 'patches-12.09-12.09', label: 'Patch 12.09', kind: 'patch', count: 3 },
    { value: 'patches-13.00-13.00', label: 'Patch 13.00', kind: 'patch', count: 3 },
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
  expect(screen.getByRole('button', { name: /^Edit patch: Patch: Patches 12\.08/ })).toBeTruthy()
  expect(screen.queryAllByRole('button', { name: /^Reset/ })).toHaveLength(0)
})

it('shows event as a chip with season and patches', () => {
  chips(props('patches-12.08-13.00'))
  expect(screen.getByRole('button', { name: /^Edit event:/ })).toBeTruthy()
})

it('resets a chosen season to the page default', () => {
  const p = props('2026')
  chips(p)
  fireEvent.click(screen.getByRole('button', { name: 'Reset season' }))
  expect(p.onWindow).toHaveBeenLastCalledWith('patches-12.08-13.00')
})

it('ticks patches as one stretch from the oldest to the newest', () => {
  const p = props('patches-12.09-12.09')
  const f = windowParts(p).patch
  expect(f.choices.map((c) => c.value)[0]).toBe('patches-13.00-13.00')
  f.onChange([...f.values, 'patches-13.00-13.00'])
  expect(p.onWindow).toHaveBeenLastCalledWith('patches-12.09-13.00')
  const q = props('patches-12.08-13.00')
  const wide = windowParts(q).patch
  expect(wide.values).toHaveLength(3)
  // unticking a middle patch ends the stretch before it
  wide.onChange(wide.values.filter((v) => v !== 'patches-12.09-12.09'))
  expect(q.onWindow).toHaveBeenLastCalledWith('patches-12.08-12.08')
})
