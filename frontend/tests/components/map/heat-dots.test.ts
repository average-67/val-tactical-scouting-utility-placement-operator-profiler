import { afterEach, expect, it, vi } from 'vitest'
import { heatDots } from '@/components/map/heat-dots'

afterEach(() => vi.restoreAllMocks())

it('draws bigger dots for bigger values and none for the lowest', () => {
  const fillRect = vi.fn()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    fillRect,
    drawImage: () => {},
  } as never)
  const box = document.createElement('div')
  Object.defineProperties(box, { clientWidth: { value: 12 }, clientHeight: { value: 4 } })
  const canvas = box.appendChild(document.createElement('canvas'))
  const steps = [0.05, 0.5, 1]
  heatDots(canvas, {
    value: (u) => steps[Math.floor(u * 3)],
    colours: new Uint8ClampedArray(256 * 3),
  })
  expect(fillRect.mock.calls.map((c) => c[2])).toEqual([2, 4])
})
