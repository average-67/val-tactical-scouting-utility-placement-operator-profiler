import { afterEach, expect, it, vi } from 'vitest'
import { leave } from '@/lib/app/leave'

afterEach(() => vi.unstubAllGlobals())

const fake = () => {
  const run = { onfinish: null as null | (() => void), cancel: vi.fn() }
  const el = { animate: vi.fn(() => run) } as unknown as Element
  return { el, run }
}

it('runs done at once when the user asks for reduced motion', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  const done = vi.fn()
  const { el } = fake()
  leave([el], done)
  expect(done).toHaveBeenCalledOnce()
  expect((el as unknown as { animate: () => void }).animate).not.toHaveBeenCalled()
})

it('shrinks each element one after another and runs done when the last one ends', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  const done = vi.fn()
  const a = fake()
  const b = fake()
  leave([a.el, b.el], done)
  const delay = (x: ReturnType<typeof fake>) =>
    (x.el.animate as unknown as ReturnType<typeof vi.fn>).mock.calls[0]![1].delay
  expect([delay(a), delay(b)]).toEqual([0, 140])
  expect(done).not.toHaveBeenCalled()
  b.run.onfinish!()
  expect(done).toHaveBeenCalledOnce()
})
