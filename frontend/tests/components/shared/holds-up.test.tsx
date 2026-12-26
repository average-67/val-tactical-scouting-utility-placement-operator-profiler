import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { HoldsUp } from '@/components/shared/holds-up'

type LinkProps = { to: string; hash?: string; children: ReactNode }

vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, hash, children, ...rest }: LinkProps) => (
    <a href={hash ? `${to}#${hash}` : to} {...rest}>
      {children}
    </a>
  ),
}))

afterEach(cleanup)

const row = {
  kind: 'comp' as const,
  ours: { count: 68, total: 100 },
  guess: { count: 53, total: 100 },
  result: 'holds_up' as const,
}

it('links the word to its test and tells the numbers on focus', async () => {
  render(<HoldsUp row={row} />)
  const link = screen.getByRole('link', { name: 'Tested' })
  expect(link.getAttribute('href')).toBe('/accuracy#comp')
  fireEvent.focus(link)
  const tip = await screen.findByRole('tooltip')
  expect(tip.textContent).toContain('right in 68 of 100 maps (68%), a plain guess in 53%')
})

it('says history only, and too few games only when the row says so', () => {
  render(<HoldsUp row={{ ...row, result: 'record_only' }} />)
  expect(screen.getByText('History only')).toBeTruthy()
  render(<HoldsUp row={{ ...row, result: 'too_few_games' }} />)
  expect(screen.getByRole('link', { name: 'Too few games' }).getAttribute('href')).toBe('/accuracy')
})

it('draws nothing while the accuracy row is missing', () => {
  const { container } = render(<HoldsUp />)
  expect(container.textContent).toBe('')
})
