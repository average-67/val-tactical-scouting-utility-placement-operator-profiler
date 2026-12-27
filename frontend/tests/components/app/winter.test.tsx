import { render } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Winter } from '@/components/app/winter'
import { useAccess, useBackgroundEffects } from '@/lib/app/theme'

const shown = (day: string) => {
  vi.setSystemTime(new Date(day))
  return render(<Winter />).container.querySelector('[data-winter]') !== null
}

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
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
