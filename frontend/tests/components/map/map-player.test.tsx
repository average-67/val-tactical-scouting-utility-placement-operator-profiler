import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

import { MapPlayer } from '@/components/map/map-player'
import { groupsOf, placeAt, trailsOf } from '@/components/map/replay'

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

it('breaks a path where the player died', () => {
  const walked = [0, 10, 20, 30].map((t) => ({ t, u: t / 40, v: 0 }))
  const trails = trailsOf({ steps: walked, out: [[12, 20]] }, 0, 30)
  expect(trails.map((trail) => trail.map((p) => p.t))).toEqual([
    [0, 10],
    [20, 30, 30],
  ])
})

const side = { title: null, rows: [] }
const events = [
  {
    key: 'k',
    t: 90,
    row: 0 as const,
    layer: 'kills',
    name: 'Ann killed Bob',
    look: '',
    mark: null,
  },
]

const player = (length = 120, list = events) =>
  render(
    <MapPlayer
      label="The map"
      floor={null}
      speed={30}
      step={5}
      length={length}
      tracks={[{ key: 'a', name: 'Ann', picture: null, look: '', ink: '', steps, out: [] }]}
      events={list}
      layers={[{ key: 'kills', label: 'Kills', icon: null }]}
      rows={['Ours', 'Theirs']}
      teams={() => [side, side]}
    />,
  )

const shown = () => screen.getByRole('img').getAttribute('aria-label')

it('puts events that would cover each other under one mark', () => {
  const at = (...times: number[]) => times.map((t) => ({ ...events[0]!, t }))
  const groups = groupsOf(at(10, 15, 19, 21, 60), 10)
  expect(groups.map((group) => group.map((e) => e.t))).toEqual([[10, 15, 19], [21], [60]])
})

it('stands still until it is played, faster when asked, and stops at the end', () => {
  vi.useFakeTimers()
  player()
  act(() => void vi.advanceTimersByTime(1000))
  expect(shown()).toBe('The map at 0:00')
  fireEvent.click(screen.getByRole('button', { name: '4x' }))
  fireEvent.click(screen.getByRole('button', { name: 'Play' }))
  act(() => void vi.advanceTimersByTime(1050))
  expect(shown()).toBe('The map at 2:00')
  expect(screen.getByRole('button', { name: 'Play' })).toBeTruthy()
})

it('jumps to just before an event, and a hidden layer leaves the rail', () => {
  player()
  fireEvent.click(screen.getByRole('button', { name: '1:30: Ann killed Bob' }))
  expect(shown()).toBe('The map at 1:00')
  fireEvent.click(screen.getByRole('button', { name: 'Kills' }))
  expect(screen.queryByRole('button', { name: '1:30: Ann killed Bob' })).toBeNull()
  expect(screen.getByRole('button', { name: 'Next event' }).hasAttribute('disabled')).toBe(true)
})

it('steps through events closer than a second of play, at 4x', () => {
  vi.useFakeTimers()
  player(
    400,
    [200, 210].map((t) => ({ ...events[0]!, key: `k${t}`, t, layer: 'spikes' })),
  )
  const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
  press('4x')
  press('Next event')
  expect(shown()).toBe('The map at 2:50')
  press('Next event')
  expect(shown()).toBe('The map at 3:00')
  press('Previous event')
  expect(shown()).toBe('The map at 2:50')
})
