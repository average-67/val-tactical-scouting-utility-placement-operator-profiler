import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { DisplayMenu } from '@/components/app/display-menu'
import { useAccess, useBackgroundEffects } from '@/lib/app/theme'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  useAccess.setState({ still: false })
  useBackgroundEffects.setState({ waves: true, snow: true })
})

it.each(['Waves', 'Snow'])('turns %s on when clicked under Reduce motion', (name) => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
  useAccess.setState({ still: true })
  useBackgroundEffects.setState({ waves: false, snow: false })
  render(<DisplayMenu />)
  fireEvent.click(screen.getByRole('button', { name: /Display/ }))
  const effect = screen.getByRole('switch', { name })
  fireEvent.click(effect)
  expect(effect.getAttribute('aria-checked')).toBe('true')
})
