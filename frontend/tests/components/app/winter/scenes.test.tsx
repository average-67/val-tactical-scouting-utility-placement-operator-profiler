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

it('a click leaves him his clothes, and the one at the foot keeps his own', () => {
  now.outfit = outfit(['wizard', 'staff', '#555555', '#222222'])
  show('2026-12-25T12:00')
  const head = render(<HeadWinter />).container
  const foot = render(<FooterWinter />).container
  fireEvent.click(head.querySelector('button')!)
  expect([wearing(head)('#555555'), wearing(foot)('#555555')]).toEqual([true, false])
})

it('his penguin has a scarf in his colour, and a hit on it knocks snow loose', () => {
  now.outfit = outfit(['wizard', 'staff', '#555555', '#222222'])
  const [man, penguin] = show('2026-12-25T12:00').querySelectorAll('button')
  expect([man, penguin].map((b) => wearing(b)('#222222'))).toEqual([true, true])
  fireEvent.click(penguin)
  expect(loose.bits.length).toBeGreaterThan(0)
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
