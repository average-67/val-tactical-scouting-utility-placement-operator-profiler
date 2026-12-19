import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { PanelProps } from '@/components/filters/filter-panel'
import { WindowChips } from '@/components/filters/window-fields'
import { windowFields } from '@/components/filters/window-parts'
import { Options } from '@/components/filters/select'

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

const chips = (p: PanelProps) =>
  render(
    <ul>
      <WindowChips p={p} />
    </ul>,
  )

it('keeps the reason a recent window already carries when the panel has none of its own', () => {
  const recent = windowFields(props({})).find((f) => f.key === 'window-recent')!
  render(<Options f={recent} done={() => {}} />)
  const option = screen.getByRole('option', { name: /^Last 10/ })
  expect(option.getAttribute('aria-disabled')).toBe('true')
  expect(option.textContent).toContain('No games for this team on Bind in Last 10')
})

it('names one map in the privacy reason, not the plural', () => {
  chips(
    props({
      window: 'patches-10.00-10.00',
      patches: [
        { value: '10.00', label: '10.00' },
        { value: '11.00', label: '11.00' },
      ],
      hidden: { 'patches-10.00-11.00': 3 },
    }),
  )
  fireEvent.click(screen.getByRole('button', { name: 'Edit patch: Patch: 10.00' }))
  fireEvent.click(screen.getByRole('button', { name: /^to/i }))
  expect(
    screen.getByText('Not shown: 3 maps, too close to another count to keep a single map private'),
  ).toBeTruthy()
})

const seasonPage = (window: string) =>
  props({
    windows: [
      { value: 'all', label: 'All games', kind: 'all', count: 40 },
      {
        value: '2026',
        label: 'Season 2026',
        kind: 'season',
        count: 20,
        also: ['2026~patches-12.02-13.00'],
      },
      {
        value: 'patches-12.08-13.00',
        label: 'Patches 12.08–13.00',
        kind: 'meta',
        count: 10,
        also: ['2026~patches-12.08-13.00'],
      },
      { value: 'last-10', label: 'Last 10', kind: 'last', count: 10 },
    ],
    patches: [
      { value: '12.08', label: '12.08' },
      { value: '13.00', label: '13.00' },
    ],
    window,
    defaultWindow: 'patches-12.08-13.00',
  })

it('offers no reset while every window chip is at the page default', () => {
  chips(seasonPage('patches-12.08-13.00'))
  expect(screen.getByRole('button', { name: /^Edit patch: Patch: 12\.08–13\.00/ })).toBeTruthy()
  expect(screen.queryAllByRole('button', { name: /^Reset/ })).toHaveLength(0)
})

it('keeps event and recent out of the chips and in the filters panel', () => {
  const p = seasonPage('patches-12.08-13.00')
  chips(p)
  expect(screen.queryByRole('button', { name: /^Edit (event|recent):/ })).toBeNull()
  expect(windowFields(p).map((f) => f.label)).toEqual(['Recent'])
})

it('resets one chip to its default and keeps the others when the result is served', () => {
  const p = seasonPage('2026')
  chips(p)
  fireEvent.click(screen.getByRole('button', { name: 'Reset season' }))
  expect(p.onWindow).toHaveBeenLastCalledWith('all')
  fireEvent.click(screen.getByRole('button', { name: 'Reset patch' }))
  expect(p.onWindow).toHaveBeenLastCalledWith('2026~patches-12.08-13.00')
})
