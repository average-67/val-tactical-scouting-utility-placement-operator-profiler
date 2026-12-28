import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { MapSwitch } from '@/components/map/map-switch'

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
}

const played = new Map([
  ['haven', 2],
  ['lotus', 4],
  ['bind', 0],
])
const names = () => screen.getByRole('group', { name: 'Map' }).textContent

it('lists all maps first, then the most played, and tells which was picked', () => {
  const onPick = vi.fn()
  const onAll = vi.fn()
  render(<MapSwitch played={played} map="lotus" onPick={onPick} onAll={onAll} />)
  expect(names()).toBe('All mapsLotusHaven')
  fireEvent.click(screen.getByText('Haven'))
  expect(onPick).toHaveBeenCalledWith('haven')
  fireEvent.click(screen.getByText('All maps'))
  expect(onAll).toHaveBeenCalledOnce()
})

it('keeps the chosen map when it was not played and leaves out all maps', () => {
  render(<MapSwitch played={played} map="split" onPick={vi.fn()} noAll="One map only" />)
  expect(names()).toBe('LotusHavenSplit')
  expect(screen.getByText('Why not all maps?')).toBeTruthy()
})
