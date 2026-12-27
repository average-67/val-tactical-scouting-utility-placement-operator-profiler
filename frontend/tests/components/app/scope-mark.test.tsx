import { render } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { ScopeMark } from '@/components/app/scope-mark'

const frames = new Map<number, FrameRequestCallback>()
let next = 0
let reduce = false

beforeEach(() => {
  frames.clear()
  reduce = false
  vi.stubGlobal('matchMedia', () => ({ matches: reduce }))
  vi.stubGlobal(
    'requestAnimationFrame',
    (cb: FrameRequestCallback) => (frames.set(++next, cb), next),
  )
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id))
  const ctx = { clearRect: vi.fn(), fillRect: vi.fn(), globalAlpha: 1, fillStyle: '' }
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('draws still when not live', () => {
  const view = render(<ScopeMark letter="l" />)
  expect(view.container.querySelectorAll('rect')).toHaveLength(5)
  expect(frames.size).toBe(0)
})

it('sweeps while live and stops when unmounted', () => {
  const view = render(<ScopeMark live />)
  expect(frames.size).toBe(1)
  const [id, cb] = [...frames][0]
  frames.delete(id)
  cb(performance.now() + 800)
  expect(frames.size).toBe(1)
  view.unmount()
  expect(frames.size).toBe(0)
})

it('draws nothing while the other layout hides it', () => {
  const rect = vi.fn()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ clearRect: rect } as never)
  HTMLElement.prototype.checkVisibility = () => false
  render(<ScopeMark live />)
  ;[...frames.values()][0](performance.now() + 800)
  expect(rect).not.toHaveBeenCalled()
  Reflect.deleteProperty(HTMLElement.prototype, 'checkVisibility')
})

it('stays still under reduced motion', () => {
  reduce = true
  render(<ScopeMark live />)
  expect(frames.size).toBe(0)
})
