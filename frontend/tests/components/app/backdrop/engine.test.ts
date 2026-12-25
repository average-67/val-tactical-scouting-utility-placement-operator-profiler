import { afterEach, expect, it, vi } from 'vitest'
import { createEngine } from '@/components/app/backdrop/engine'

const scene = () => ({ layout: vi.fn(), frame: vi.fn(), dispose: vi.fn() })

function start(reduced: boolean) {
  const raf = vi.fn(() => 1)
  vi.stubGlobal('requestAnimationFrame', raf)
  vi.stubGlobal('cancelAnimationFrame', vi.fn())
  vi.stubGlobal('matchMedia', () => ({
    matches: reduced,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
  const ctx = { fillStyle: '#000000' } as unknown as CanvasRenderingContext2D
  const engine = createEngine(document.createElement('canvas'), ctx, {
    light: () => false,
    subscribe: () => () => {},
  })
  return { engine, raf }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

it('draws one still frame per scene with reduced motion and never starts the loop', () => {
  const { engine, raf } = start(true)
  const [a, b] = [scene(), scene()]
  engine.setScene(b)
  engine.setScene(a)
  expect(b.frame).toHaveBeenCalledOnce()
  expect(a.frame).toHaveBeenCalledOnce()
  expect(b.dispose).toHaveBeenCalledOnce()
  expect(raf).not.toHaveBeenCalled()
  engine.destroy()
})

it('disposes the old scene and keeps one pending frame with motion on', () => {
  const { engine, raf } = start(false)
  const [a, b] = [scene(), scene()]
  engine.setScene(a)
  engine.setScene(b)
  expect(a.dispose).toHaveBeenCalledOnce()
  expect(b.layout).toHaveBeenCalledOnce()
  expect(raf).toHaveBeenCalledOnce()
  engine.destroy()
  expect(b.dispose).toHaveBeenCalledOnce()
})

function run(reduced = false, host: Partial<Parameters<typeof createEngine>[2]> = {}) {
  const queue = new Map<number, FrameRequestCallback>()
  let id = 0
  let clock = 1000
  vi.spyOn(performance, 'now').mockImplementation(() => clock)
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => (queue.set(++id, cb), id))
  vi.stubGlobal('cancelAnimationFrame', (n: number) => queue.delete(n))
  vi.stubGlobal('matchMedia', () => ({
    matches: reduced,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
  const ctx = { fillStyle: '#000000' } as unknown as CanvasRenderingContext2D
  const canvas = document.createElement('canvas')
  const engine = createEngine(canvas, ctx, {
    light: () => false,
    subscribe: () => () => {},
    ...host,
  })
  const s = scene()
  engine.setScene(s)
  s.frame.mockClear()
  const advance = (ms: number) => {
    for (const end = clock + ms; clock < end;) {
      clock += 8
      const due = [...queue]
      queue.clear()
      due.forEach(([, cb]) => cb(clock))
    }
  }
  return { engine, s, advance, queue, canvas }
}

it('keeps the waves moving at 15 fps while the pointer rests', () => {
  const { engine, s, advance, queue } = run()
  advance(4000)
  s.frame.mockClear()
  advance(1000)
  expect(s.frame.mock.calls.length).toBeGreaterThanOrEqual(12)
  expect(s.frame.mock.calls.length).toBeLessThanOrEqual(16)
  expect(queue.size).toBe(1)
  engine.destroy()
})

it('draws at 30 fps while the pointer moves', () => {
  const { engine, s, advance } = run()
  advance(4000)
  s.frame.mockClear()
  for (let n = 0; n < 10; n++) {
    window.dispatchEvent(
      Object.assign(new Event('pointermove'), { pointerType: 'mouse', clientX: n, clientY: 5 }),
    )
    advance(100)
  }
  expect(s.frame.mock.calls.length).toBeGreaterThanOrEqual(24)
  engine.destroy()
})

it('lets the pointer glow go once the pointer has rested for the wake window', () => {
  const { engine, s, advance } = run()
  window.dispatchEvent(
    Object.assign(new Event('pointermove'), { pointerType: 'mouse', clientX: 5, clientY: 5 }),
  )
  advance(500)
  expect((s.frame.mock.lastCall as [{ pointer: { on: boolean } }])[0].pointer.on).toBe(true)
  advance(2000)
  expect((s.frame.mock.lastCall as [{ pointer: { on: boolean } }])[0].pointer.on).toBe(false)
  engine.destroy()
})

it('stops with the waves off and starts again when they come back', () => {
  let waves = true
  let notify = () => {}
  const { engine, s, advance, queue } = run(false, {
    motion: () => waves,
    subscribe: (onChange) => ((notify = onChange), () => {}),
  })
  waves = false
  notify()
  expect(queue.size).toBe(0)
  s.frame.mockClear()
  advance(1000)
  expect(s.frame).not.toHaveBeenCalled()
  waves = true
  notify()
  advance(1000)
  expect(s.frame.mock.calls.length).toBeGreaterThanOrEqual(12)
  engine.destroy()
})

it('redraws at once after a resize', () => {
  const { engine, s, advance } = run()
  advance(4000)
  s.frame.mockClear()
  vi.stubGlobal('innerWidth', innerWidth + 200)
  window.dispatchEvent(new Event('resize'))
  expect(s.frame).toHaveBeenCalledOnce()
  engine.destroy()
})

it('keeps the layout when only the page zoom changes', () => {
  vi.stubGlobal('innerWidth', 1280)
  vi.stubGlobal('innerHeight', 720)
  vi.stubGlobal('devicePixelRatio', 1)
  const { engine, s } = run()
  s.layout.mockClear()
  vi.stubGlobal('innerWidth', 2560)
  vi.stubGlobal('innerHeight', 1440)
  vi.stubGlobal('devicePixelRatio', 0.5)
  window.dispatchEvent(new Event('resize'))
  expect(s.layout).not.toHaveBeenCalled()
  engine.destroy()
})

it('lays out a capped scene at 25% zoom', () => {
  vi.stubGlobal('innerWidth', 7680)
  vi.stubGlobal('innerHeight', 4320)
  vi.stubGlobal('devicePixelRatio', 0.25)
  const { engine, s } = run()
  const [c] = s.layout.mock.calls[0]
  expect(c.width * c.height).toBeLessThanOrEqual(3.7e6 * 1.01)
  engine.destroy()
})

it('stops asking for frames while the tab is hidden and resumes when it shows', () => {
  const { engine, s, advance, queue } = run()
  const hide = (hidden: boolean) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
    document.dispatchEvent(new Event('visibilitychange'))
  }
  hide(true)
  expect(queue.size).toBe(0)
  advance(1000)
  expect(s.frame).not.toHaveBeenCalled()
  hide(false)
  expect(queue.size).toBe(1)
  engine.destroy()
})

it('keeps the canvas under 2.5 million pixels on a dense screen', () => {
  vi.stubGlobal('devicePixelRatio', 3)
  vi.stubGlobal('innerWidth', 1920)
  vi.stubGlobal('innerHeight', 1080)
  const { engine, canvas } = run()
  expect(canvas.width * canvas.height).toBeLessThanOrEqual(2.5e6 * 1.01)
  engine.destroy()
})
