import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

import { MapPlayer } from '@/components/map/map-player'
import { placeAt } from '@/components/map/replay'

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
}

const steps = [
  { t: 10, u: 0, v: 0 },
  { t: 20, u: 1, v: 0.5 },
]

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

it('finds the place between two steps, none while out', () => {
  expect(placeAt({ steps, out: [] }, 15)).toEqual({ u: 0.5, v: 0.25 })
  expect(placeAt({ steps, out: [] }, 0)).toEqual({ u: 0, v: 0 })
  expect(placeAt({ steps, out: [] }, 99)).toEqual({ u: 1, v: 0.5 })
  expect(placeAt({ steps, out: [[12, 20]] }, 15)).toBeUndefined()
  expect(placeAt({ steps: [], out: [] }, 15)).toBeUndefined()
})

const player = () =>
  render(
    <MapPlayer
      label="The map"
      floor={null}
      speed={30}
      step={5}
      length={60}
      tracks={[{ key: 'a', name: 'Ann', picture: null, look: '', steps, out: [] }]}
      marks={[{ key: 'k', t: 30, u: 0, v: 0, name: 'Ann killed Bob', look: '' }]}
      markName="kill"
    >
      {(t) => <p>now {t}</p>}
    </MapPlayer>,
  )

it('stands still until it is played, and stops at the end', () => {
  vi.useFakeTimers()
  player()
  act(() => void vi.advanceTimersByTime(1000))
  expect(screen.getByText('now 0')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Play' }))
  act(() => void vi.advanceTimersByTime(5000))
  expect(screen.getByText('now 60')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Play' })).toBeTruthy()
})

it('jumps to a kill and shows its mark from then on', () => {
  player()
  const mark = () => document.querySelector('[data-tip="Ann killed Bob"]')
  expect(mark()).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Next kill' }))
  expect(screen.getByRole('img', { name: 'The map at 0:30' })).toBeTruthy()
  expect(mark()).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Next kill' }).hasAttribute('disabled')).toBe(true)
})
