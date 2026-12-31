import { expect, it, vi } from 'vitest'
import { stillMotion } from '@/lib/app/motion/motion'
import { useAccess } from '@/lib/app/theme'

it('applies display choices to the page and counts reduced motion as still', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  expect(stillMotion()).toBe(false)
  useAccess.getState().setAccess({ still: true, size: 'large', safe: true })
  const root = document.documentElement.dataset
  expect([root.motion, root.size, root.palette, root.contrast]).toEqual([
    'reduce',
    'large',
    'safe',
    '',
  ])
  expect(stillMotion()).toBe(true)
  expect(JSON.parse(localStorage.getItem('access') ?? '{}')).toEqual({
    still: true,
    size: 'large',
    contrast: false,
    safe: true,
  })
  useAccess.getState().setAccess({ still: false, size: 'normal', safe: false })
  vi.unstubAllGlobals()
})
