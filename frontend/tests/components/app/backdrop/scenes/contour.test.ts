import { expect, it, vi } from 'vitest'
import type { SceneContext } from '@/components/app/backdrop/scene'
import { contour } from '@/components/app/backdrop/scenes/contour'

it('stamps a first pointer move once per step of its own length, not across the screen', () => {
  const canvas = { width: 800, height: 600 } as HTMLCanvasElement
  const ctx = {
    createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    clearRect: vi.fn(),
    putImageData: vi.fn(),
    setTransform: vi.fn(),
    stroke: vi.fn(),
  } as unknown as CanvasRenderingContext2D
  const c: SceneContext = {
    ctx,
    canvas,
    width: 800,
    height: 600,
    dpr: 1,
    colours: { ink: [0, 0, 0], brand: [255, 0, 0] },
    light: false,
    pointer: { x: 100, y: 100, on: true },
  }
  vi.stubGlobal(
    'Path2D',
    class {
      moveTo() {}
      lineTo() {}
    },
  )
  const scene = contour()
  scene.layout(c)
  scene.frame(c, 0, 16)
  const now = vi.spyOn(performance, 'now')
  now.mockClear()
  c.pointer.x = 160
  c.pointer.y = 100
  scene.frame(c, 16, 16)
  expect(now.mock.calls.length).toBeGreaterThan(0)
  expect(now.mock.calls.length).toBeLessThan(40)
  vi.unstubAllGlobals()
})
