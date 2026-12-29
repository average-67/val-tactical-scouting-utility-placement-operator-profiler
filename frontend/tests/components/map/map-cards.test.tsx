import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { expect, it, vi } from 'vitest'
import { MapCards } from '@/components/map/map-cards'

type LinkProps = { search: { map?: string }; children: ReactNode }

vi.mock('@tanstack/react-router', () => ({
  Link: ({ search, children, ...rest }: LinkProps) => (
    <a {...rest} href={`?map=${search.map ?? ''}`}>
      {children}
    </a>
  ),
}))

const played = new Map([
  ['lotus', 4],
  ['haven', 2],
])
const chosen = () =>
  screen.getAllByRole('link').filter((b) => b.getAttribute('aria-current') === 'true')

it('tells a screen reader which map is chosen', () => {
  const linkOf = (map?: string) => ({ to: '.', search: { map } }) as const
  const props = { maps: ['lotus', 'haven'], played, all: 6, linkOf }
  const { rerender } = render(<MapCards {...props} selected="haven" />)
  expect(chosen().map((b) => b.textContent)).toEqual([expect.stringContaining('Haven')])
  expect(chosen()[0].getAttribute('href')).toBe('?map=haven')
  rerender(<MapCards {...props} />)
  expect(chosen().map((b) => b.textContent)).toEqual([expect.stringContaining('All maps')])
})
