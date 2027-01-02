import { afterEach, expect, it, vi } from 'vitest'
import { createEngine } from '@/components/app/backdrop/engine'
import { contour } from '@/components/app/backdrop/scenes/contour'
import { numbers } from '@/components/app/backdrop/scenes/numbers'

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

function run(
  reduced = false,
  host: Partial<Parameters<typeof createEngine>[2]> = {},
  ctx: object = { fillStyle: '#000000' },
) {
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
  const canvas = document.createElement('canvas')
  const engine = createEngine(canvas, ctx as CanvasRenderingContext2D, {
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

it('leaves no red on the waves that stop under a press and a trail', () => {
  vi.stubGlobal('getComputedStyle', () => ({
    getPropertyValue: (name: string) => (name === '--brand' ? '#ff0000' : '#ffffff'),
  }))
  let waves = true
  let notify = () => {}
  let red = 0
  const ctx = {
    fillStyle: '',
    clearRect: () => (red = 0),
    fillRect() {
      red += Number(this.fillStyle.startsWith('rgb(255 0 0'))
    },
  }
  const { engine, advance } = run(
    false,
    { motion: () => waves, subscribe: (onChange) => ((notify = onChange), () => {}) },
    ctx,
  )
  engine.setScene(contour())
  const mouse = (kind: string, x: number) =>
    dispatchEvent(
      Object.assign(new MouseEvent(kind, { clientX: x, clientY: 300 }), { pointerType: 'mouse' }),
    )
  const press = () => {
    mouse('pointerdown', 300)
    for (let x = 300; x < 700; x += 40) {
      mouse('pointermove', x)
      advance(40)
    }
  }
  press()
  expect(red).toBeGreaterThan(0)
  waves = false
  notify()
  expect(red).toBe(0)
  press()
  waves = true
  notify()
  expect(red).toBe(0)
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

it.each([contour, numbers])('%o rolls its scene again only when the width changes', (make) => {
  const s = make()
  const at = (width: number, height: number) =>
    ({ width, height, dpr: 1, colours: { ink: [0, 0, 0], brand: [0, 0, 0] } }) as never
  s.layout(at(390, 700))
  const random = vi.spyOn(Math, 'random')
  s.layout(at(390, 780))
  expect(random).not.toHaveBeenCalled()
  s.layout(at(780, 390))
  expect(random).toHaveBeenCalled()
  random.mockRestore()
})
