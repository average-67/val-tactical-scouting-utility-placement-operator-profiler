import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { MapView } from '@/components/map/map-view'

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
})
afterEach(() => (cleanup(), vi.unstubAllGlobals()))

const POINT = { id: 'a', u: 0.5, v: 0.5, weight: 5, label: 'A Main' }

const escape = () => {
  const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
  fireEvent(document.body, event)
  return event.defaultPrevented
}

it('closes the card of a mark on Escape, and leaves the key alone when none is open', () => {
  render(<MapView map="haven" unit="rounds" points={[POINT]} />)
  expect(escape()).toBe(false)
  fireEvent.mouseOver(screen.getByRole('img', { name: /A Main/ }))
  expect(screen.getByRole('status', { hidden: true }).textContent).toContain('A Main')
  expect(escape()).toBe(true)
  expect(screen.queryByRole('status', { hidden: true })).toBeNull()
})

it('unpins a mark with the Escape that closes its card, and only then', () => {
  const onSelect = vi.fn()
  render(<MapView map="haven" unit="rounds" points={[POINT]} selected="a" onSelect={onSelect} />)
  expect(screen.getByRole('status', { hidden: true }).textContent).toContain('Pinned')
  expect(escape()).toBe(false)
  fireEvent.focus(screen.getByRole('button'))
  expect(escape()).toBe(true)
  expect(onSelect).toHaveBeenCalledWith(undefined)
})
