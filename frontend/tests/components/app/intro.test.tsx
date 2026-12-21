import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

// the mark runs its own frame loop; this file counts only the intro's
vi.mock('@/components/app/scope-mark', () => ({ ScopeMark: () => null }))

const frames = new Map<number, FrameRequestCallback>()
let next = 0
let images: { onload?: () => void }[] = []

beforeEach(() => {
  frames.clear()
  images = []
  sessionStorage.clear()
  vi.resetModules()
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
  vi.stubGlobal(
    'requestAnimationFrame',
    (cb: FrameRequestCallback) => (frames.set(++next, cb), next),
  )
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id))
  vi.stubGlobal(
    'Image',
    class {
      onload?: () => void
      constructor() {
        images.push(this)
      }
    },
  )
  const ctx = {
    drawImage: vi.fn(),
    getImageData: (_x: number, _y: number, w: number, h: number) => ({
      data: new Uint8ClampedArray(w * h * 4),
    }),
    clearRect: vi.fn(),
    fillRect: vi.fn(),
  }
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

async function mount() {
  const { Intro } = await import('@/components/app/intro')
  const view = render(
    <QueryClientProvider client={new QueryClient()}>
      <Intro name="Scout" />
    </QueryClientProvider>,
  )
  return view
}

it('stops its frame loop once the intro has hidden', async () => {
  const view = await mount()
  act(() => images[0].onload?.())
  expect(frames.size).toBe(1)
  act(() => {
    const [id, cb] = [...frames][0]
    frames.delete(id)
    cb(performance.now())
  })
  expect(frames.size).toBe(1)
  act(() => void window.dispatchEvent(new KeyboardEvent('keydown', { key: 'x' })))
  act(() => void vi.advanceTimersByTime(600))
  expect(view.container.querySelector('.intro')).toBeNull()
  expect(frames.size).toBe(0)
})

it('does not start a loop when the image loads after the intro is gone', async () => {
  const view = await mount()
  view.unmount()
  act(() => images[0].onload?.())
  expect(frames.size).toBe(0)
})
