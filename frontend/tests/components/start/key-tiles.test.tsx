import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { expect, it, vi } from 'vitest'
import { KeyTiles } from '@/components/start/key-tiles'

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: { children: ReactNode }) => <a href="/report">{children}</a>,
}))

const key = {
  k: 'a',
  verb: 'Ban',
  title: 'Split',
  counts: 'They win there',
  why: 'Their best map.',
  share: { count: 15, total: 20 },
  unit: 'maps',
  art: null,
  next: { note: 'Pick', title: 'Haven', share: { count: 10, total: 23 } },
}

it('shows each key as a picture with a verb, a name, a number and the next step', () => {
  render(<KeyTiles team="cloud9" window="all" keys={[key, { ...key, k: 'b', title: 'Two' }]} />)
  const [first, second] = screen.getAllByRole('listitem')
  expect(first!.textContent).toMatch(/^BanSplitThey win there75%.*PickHaven43%$/)
  expect(first!.textContent).not.toContain('Their best map.')
  expect(second!.textContent).toMatch(/^BanTwo/)
  expect(screen.getByRole('link', { name: /Match report/ })).toBeTruthy()
})

it('draws nothing without a key', () => {
  const { container } = render(<KeyTiles team="cloud9" window="all" keys={[]} />)
  expect(container.textContent).toBe('')
})
