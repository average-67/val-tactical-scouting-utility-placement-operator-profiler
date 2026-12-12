import { afterEach, expect, it, vi } from 'vitest'
import { createEngine } from './engine'

const scene = () => ({ layout: vi.fn(), frame: vi.fn(), dispose: vi.fn() })

function start(reduced: boolean) {
  const raf = vi.fn(() => 1)
  vi.stubGlobal('requestAnimationFrame', raf)
  vi.stubGlobal('cancelAnimationFrame', vi.fn())
  vi.stubGlobal('matchMedia', () => ({ matches: reduced, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  const ctx = { fillStyle: '#000000' } as unknown as CanvasRenderingContext2D
  const engine = createEngine(document.createElement('canvas'), ctx, { light: () => false, subscribe: () => () => {} })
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
