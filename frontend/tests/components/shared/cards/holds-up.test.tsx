import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { HoldsUp } from '@/components/shared/cards/holds-up'
import { TipLayer } from '@/components/shared/tips/tip-layer'
import { WHY } from '@/lib/stats/accuracy-words'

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

it('links the icon to its test and tells the word and the numbers on focus', () => {
  render(
    <>
      <TipLayer />
      <HoldsUp row={row} />
    </>,
  )
  const link = screen.getByRole('link', { name: 'Tested' })
  expect(link.getAttribute('href')).toBe('/accuracy#comp')
  vi.spyOn(link, 'matches').mockImplementation((asked) => asked === ':focus-visible')
  fireEvent.focusIn(link)
  const tip = screen.getByRole('tooltip')
  expect(tip.textContent).toContain('Tested')
  expect(tip.textContent).toContain('Right on later games')
  expect(tip.textContent).toContain('Our call68%68/100 maps')
  expect(tip.textContent).toContain('Plain guess53%')
})

it('keeps the words alone when there is no plain guess to draw beside ours', () => {
  render(<HoldsUp row={{ ...row, guess: null }} />)
  expect(screen.getByRole('link', { name: 'Tested' }).getAttribute('data-tip')).toBe(
    `Tested\n${WHY.holds_up}`,
  )
})

it('says history only, and too few games only when the row says so', () => {
  render(<HoldsUp row={{ ...row, result: 'record_only' }} />)
  expect(screen.getByRole('link', { name: 'History only' })).toBeTruthy()
  render(<HoldsUp row={{ ...row, result: 'too_few_games' }} />)
  expect(screen.getByRole('link', { name: 'Too few games' }).getAttribute('href')).toBe('/accuracy')
})

it('keeps what the test is about beside the icon', () => {
  render(<HoldsUp row={row} label="First ban" />)
  expect(screen.getByRole('link', { name: 'First ban: Tested' }).textContent).toBe('First ban')
})

it('draws nothing while the accuracy row is missing', () => {
  const { container } = render(<HoldsUp />)
  expect(container.textContent).toBe('')
})
