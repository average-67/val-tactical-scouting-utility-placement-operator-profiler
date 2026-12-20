import { render } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { Snow } from '@/components/app/snow'

function show(reduced: boolean) {
  const ctx = { clearRect: vi.fn(), fillRect: vi.fn(), fillStyle: '', globalAlpha: 1 }
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    ctx as unknown as CanvasRenderingContext2D,
  )
  const raf = vi.fn(() => 7)
  const cancel = vi.fn()
  vi.stubGlobal('requestAnimationFrame', raf)
  vi.stubGlobal('cancelAnimationFrame', cancel)
  vi.stubGlobal('matchMedia', () => ({
    matches: reduced,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
  return { ctx, raf, cancel, ...render(<Snow />) }
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('paints the flakes once and asks for no frames with reduced motion', () => {
  const { ctx, raf } = show(true)
  expect(ctx.fillRect).toHaveBeenCalled()
  expect(raf).not.toHaveBeenCalled()
})

it('cancels its frame and stops repainting on resize once unmounted', () => {
  const { ctx, raf, cancel, unmount } = show(false)
  expect(raf).toHaveBeenCalledOnce()
  unmount()
  expect(cancel).toHaveBeenLastCalledWith(7)
  ctx.clearRect.mockClear()
  window.dispatchEvent(new Event('resize'))
  expect(ctx.clearRect).not.toHaveBeenCalled()
})
