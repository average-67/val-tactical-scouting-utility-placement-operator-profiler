import { fireEvent, render } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const now = vi.hoisted(() => ({ outfit: {} as object }))
vi.mock('@/hooks/use-outfit', () => ({ useOutfit: () => now.outfit }))

import { FooterWinter, HeadWinter } from '@/components/app/winter/scenes'
import { outfit } from '@/lib/app/hats'
import { loose, onWake } from '@/lib/app/snow-bits'
import { useAccess, useBackgroundEffects } from '@/lib/app/theme'

const show = (day: string, reduced = false) => {
  vi.setSystemTime(new Date(day))
  vi.stubGlobal('matchMedia', () => ({
    matches: reduced,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
  return render(<HeadWinter />).container
}
const shown = (day: string) => show(day).querySelector('[data-winter]') !== null

beforeEach(() => {
  now.outfit = outfit(['wizard', 'staff', '#111111', '#222222'])
  vi.useFakeTimers()
})

afterEach(() => {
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

it('a click on the snowman shakes snow loose, but not under reduced motion', () => {
  fireEvent.click(show('2026-12-25T12:00', true).querySelector('button')!)
  expect(loose.bits).toHaveLength(0)
  fireEvent.click(show('2026-12-25T12:00').querySelector('button')!)
  expect(loose.bits.length).toBeGreaterThan(0)
})

it('stays out of the way of the keyboard and of screen readers', () => {
  const buttons = show('2026-12-25T12:00').querySelectorAll('button')
  for (const b of buttons) {
    expect(b.tabIndex).toBe(-1)
    expect(b.getAttribute('aria-hidden')).toBe('true')
  }
})

const wearing = (container: HTMLElement) => (colour: string) =>
  container.querySelector(`path[fill="${colour}"]`) !== null

it('with nothing picked, a click gives him another outfit until the page changes', () => {
  now.outfit = outfit(['wizard', 'staff', '#555555', '#222222'])
  show('2026-12-25T12:00')
  const { container, rerender } = render(<HeadWinter />)
  const wears = wearing(container)
  expect(wears('#555555')).toBe(true)
  fireEvent.click(container.querySelector('button')!)
  expect(wears('#555555')).toBe(false)
  now.outfit = outfit(['crown', 'coin', '#333333', '#444444'])
  rerender(<HeadWinter />)
  expect(wears('#333333')).toBe(true)
})

it('the one at the foot of the page wears the same, also after a click', () => {
  now.outfit = outfit(['wizard', 'staff', '#666666', '#222222'])
  show('2026-12-25T12:00')
  const head = render(<HeadWinter />).container
  const foot = render(<FooterWinter />).container
  const man = [...foot.querySelectorAll('button')].find((b) => wearing(b)('#666666'))!
  fireEvent.click(head.querySelector('button')!)
  expect([wearing(head)('#666666'), wearing(man)('#666666')]).toEqual([false, false])
})

it('dressed for a pick he says so, and a click uses what he holds', () => {
  now.outfit = outfit(['wizard', 'staff', '#111111', '#222222'], 'Dressed as Lulu')
  show('2026-12-25T12:00')
  const { container } = render(<HeadWinter />)
  const man = container.querySelector('button')!
  expect(man.dataset.tip).toBe('Dressed as Lulu')
  fireEvent.click(man)
  expect(wearing(container)('#111111')).toBe(true)
})
