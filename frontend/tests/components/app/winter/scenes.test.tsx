import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Pile } from '@/components/app/winter/pile'
import { FooterWinter } from '@/components/app/winter/scenes'
import { Snow } from '@/components/app/winter/snow'
import { useAccess, useBackgroundEffects } from '@/lib/app/theme'
import { loose, onWake } from '@/lib/app/winter/snow-bits'
import { inView } from '@/lib/app/winter/snow-land'

const show = (day: string, reduced = false) => {
  vi.setSystemTime(new Date(day))
  vi.stubGlobal('matchMedia', () => ({
    matches: reduced,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
  return render(<FooterWinter />).container
}
const shown = (day: string) => show(day).querySelector('[data-winter]') !== null

beforeEach(() => {
  vi.useFakeTimers()
  for (const name of ['ResizeObserver', 'IntersectionObserver'])
    vi.stubGlobal(
      name,
      class {
        observe() {}
        disconnect() {}
      },
    )
})

afterEach(() => {
  cleanup()
  onWake(() => {})()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  useBackgroundEffects.setState({ snow: true })
  useAccess.setState({ still: false })
})

it('is there from December to February only', () => {
  expect(shown('2026-12-01T12:00')).toBe(true)
  expect(shown('2027-02-28T12:00')).toBe(true)
  expect(shown('2027-03-01T12:00')).toBe(false)
  expect(shown('2026-11-30T12:00')).toBe(false)
})

it('goes away with the Snow switch and with motion off', () => {
  useBackgroundEffects.setState({ snow: false })
  expect(shown('2026-12-25T12:00')).toBe(false)
  useBackgroundEffects.setState({ snow: true })
  useAccess.setState({ still: true })
  expect(shown('2026-12-25T12:00')).toBe(false)
})

it('a click on a figure shakes snow loose, but not under reduced motion', () => {
  fireEvent.click(show('2026-12-25T12:00', true).querySelector('button')!)
  expect(loose.bits).toHaveLength(0)
  fireEvent.click(show('2026-12-25T12:00').querySelector('button')!)
  expect(loose.bits.length).toBeGreaterThan(0)
})

it('stays out of the way of the keyboard and of screen readers', () => {
  const buttons = show('2026-12-25T12:00').querySelectorAll('button')
  expect(buttons.length).toBeGreaterThan(3)
  for (const b of buttons) {
    expect(b.tabIndex).toBe(-1)
    expect(b.getAttribute('aria-hidden')).toBe('true')
  }
})

it('only the ground carries the figures, a drift on a widget leaves them alone', () => {
  const canvas = vi.spyOn(HTMLCanvasElement.prototype, 'getContext')
  canvas.mockImplementation(function (this: HTMLCanvasElement) {
    return new Proxy({}, { get: (_, key) => (key === 'canvas' ? this : vi.fn()) }) as never
  })
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(300)
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 60, 9))
  const lifted = (shape: 'ground' | { peak: number; reach: number; deep: number; seed: number }) =>
    render(
      <div>
        <i data-stands />
        <Pile place={JSON.stringify(shape)} shape={shape} rows={8} edge={7} live />
      </div>,
    ).container.querySelector('i')!.style.translate
  expect(lifted('ground')).toMatch(/^0px -[\d.]+rem$/)
  expect(lifted({ peak: 9, reach: 22, deep: 3, seed: 2 })).toBe('')
  vi.restoreAllMocks()
})

it('catches no flakes before its card is in', () => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 60, 9))
  const caught = (visibility: 'hidden' | 'visible') => {
    render(
      <div style={{ visibility }}>
        <Pile place={visibility} shape="ground" rows={8} edge={7} live />
      </div>,
    )
    const places = inView(false, 800).length
    cleanup()
    return places
  }
  expect(caught('hidden')).toBe(0)
  expect(caught('visible')).toBe(1)
  vi.restoreAllMocks()
})

function sky(width: number) {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
    () => ({ clearRect: vi.fn(), fillRect: vi.fn(), scale: vi.fn() }) as never,
  )
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(width)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(600)
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
}

it('keeps the flakes where they are when only the height changes', () => {
  sky(0)
  render(<Snow />)
  const random = vi.spyOn(Math, 'random')
  vi.stubGlobal('innerHeight', innerHeight - 80)
  fireEvent(window, new Event('resize'))
  expect(random).not.toHaveBeenCalled()
  vi.stubGlobal('innerWidth', innerWidth - 80)
  fireEvent(window, new Event('resize'))
  expect(random).toHaveBeenCalled()
  vi.restoreAllMocks()
})

it('does no layout work for a snow that is not on screen', () => {
  sky(0)
  const measured = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect')
  render(<Snow boxed />)
  vi.advanceTimersByTime(500)
  expect(measured).not.toHaveBeenCalled()
  vi.restoreAllMocks()
})
