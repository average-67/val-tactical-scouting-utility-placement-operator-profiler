import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { expect, it, vi } from 'vitest'
import { KeyTiles } from '@/components/start/key-tiles'

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: { children: ReactNode }) => <a href="/report">{children}</a>,
}))

const key = {
  k: 'a',
  title: 'Ban Split',
  why: 'Their best map.',
  plan: 'Bring them to Haven.',
  share: { count: 15, total: 20 },
  unit: 'maps',
  art: null,
}

it('numbers the keys, each with its number and what to do', () => {
  render(<KeyTiles team="cloud9" window="all" keys={[key, { ...key, k: 'b', title: 'Two' }]} />)
  const [first, second] = screen.getAllByRole('listitem')
  expect(first!.textContent).toMatch(/^1Ban Split75%.*Their best map\.Bring them to Haven\.$/)
  expect(second!.textContent).toMatch(/^2Two/)
  expect(screen.getByRole('link', { name: /Match report/ })).toBeTruthy()
})

it('draws nothing without a key', () => {
  const { container } = render(<KeyTiles team="cloud9" window="all" keys={[]} />)
  expect(container.textContent).toBe('')
})
