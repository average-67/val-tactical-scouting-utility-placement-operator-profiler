import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { DisplayMenu } from '@/components/app/display-menu'

const pickLarger = () => {
  render(<DisplayMenu />)
  fireEvent.click(screen.getByRole('button', { name: 'Display' }))
  fireEvent.click(screen.getByRole('button', { name: 'Larger text' }))
}

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  Reflect.deleteProperty(document, 'startViewTransition')
  delete document.documentElement.dataset.motion
  delete document.documentElement.dataset.size
  localStorage.clear()
})

it('changes the text size at once where the browser cannot animate it', () => {
  pickLarger()
  expect(document.documentElement.dataset.size).toBe('larger')
})

it('animates the text size, but not with reduced motion', () => {
  const start = vi.fn(({ update }: { update: () => void }) => update())
  vi.stubGlobal('ViewTransitionTypeSet', class {})
  Object.defineProperty(document, 'startViewTransition', { configurable: true, value: start })
  pickLarger()
  expect(start).toHaveBeenCalledWith(expect.objectContaining({ types: ['text-size'] }))
  expect(document.documentElement.dataset.size).toBe('larger')
  document.documentElement.dataset.motion = 'reduce'
  fireEvent.click(screen.getByRole('button', { name: 'Normal text' }))
  expect(start).toHaveBeenCalledTimes(1)
})
