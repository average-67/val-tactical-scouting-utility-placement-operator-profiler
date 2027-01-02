import { cleanup, render } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { ScopeMark } from '@/components/app/sidebar/scope-mark'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it('sweeps at about 30 frames a second on a faster screen', () => {
  vi.useFakeTimers()
  let now = performance.now()
  let next: FrameRequestCallback = () => {}
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => ((next = cb), 1))
  vi.stubGlobal('cancelAnimationFrame', vi.fn())
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn() }))
  const drawn = vi.fn()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
    () => ({ clearRect: drawn, fillRect: vi.fn() }) as never,
  )
  render(<ScopeMark live />)
  for (let i = 0; i < 60; i++) next((now += 1000 / 60))
  expect(drawn.mock.calls.length).toBeGreaterThanOrEqual(28)
  expect(drawn.mock.calls.length).toBeLessThanOrEqual(31)
})
