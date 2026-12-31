import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useArrival } from '@/hooks/screen/use-arrival'
import { holdPlace } from '@/lib/app/motion/hold-place'

const jump = vi.fn()
Element.prototype.scrollIntoView = jump
const watched = new Set<() => void>()
const grow = () => watched.forEach((seen) => seen())
globalThis.ResizeObserver = class {
  seen: () => void
  constructor(seen: ResizeObserverCallback) {
    this.seen = () => seen([], this)
  }
  observe() {
    watched.add(this.seen)
    this.seen()
  }
  unobserve() {}
  disconnect() {
    watched.delete(this.seen)
  }
}

type RowProps = { chosen: string | boolean }

const Row = ({ chosen }: RowProps) => <p ref={useArrival<HTMLParagraphElement>(chosen)} />
const tick = () => new Promise((done) => setTimeout(done))

beforeEach(() => jump.mockClear())
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it('brings the chosen row into view when the page opens on it', async () => {
  render(<Row chosen />)
  expect(jump).not.toHaveBeenCalled()
  await tick()
  expect(jump).toHaveBeenCalledOnce()
})

it('holds it in place while the page above it grows, until the reader moves', async () => {
  render(<Row chosen />)
  await tick()
  grow()
  expect(jump).toHaveBeenCalledTimes(2)
  fireEvent.wheel(window)
  grow()
  expect(jump).toHaveBeenCalledTimes(2)
})

it('keeps the place a reader came back to, the top of the page too', async () => {
  const letGo = holdPlace(() => {})
  render(<Row chosen />)
  await tick()
  letGo()
  vi.stubGlobal('scrollY', 900)
  cleanup()
  render(<Row chosen />)
  await tick()
  expect(jump).not.toHaveBeenCalled()
})

it('goes to a row that is chosen on the page itself, wherever the reader is', () => {
  vi.stubGlobal('scrollY', 900)
  const { rerender } = render(<Row chosen={false} />)
  expect(jump).not.toHaveBeenCalled()
  rerender(<Row chosen />)
  expect(jump).toHaveBeenCalledOnce()
})

it('goes to the next one when another is chosen on the page', () => {
  vi.stubGlobal('scrollY', 900)
  const { rerender } = render(<Row chosen="OXY" />)
  rerender(<Row chosen="v1c" />)
  expect(jump).toHaveBeenCalledOnce()
})

it('stays where it is when the chosen row is in plain sight', async () => {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 300, 400, 40))
  render(<Row chosen />)
  await tick()
  expect(jump).not.toHaveBeenCalled()
  vi.restoreAllMocks()
})
