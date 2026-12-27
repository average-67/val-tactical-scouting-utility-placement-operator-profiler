import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { TeamKpis } from '@/components/page-head/team-kpis'

const maps = [
  { map: 'ascent', maps: { count: 3, total: 8 }, rounds: { count: 40, total: 80 } },
  { map: 'bind', maps: { count: 1, total: 2 }, rounds: { count: 14, total: 30 } },
]
const sides = [
  { side: 'attacker', rounds: { count: 24, total: 60 } },
  { side: 'defender', rounds: { count: 30, total: 50 } },
]
const state = vi.hoisted(() => ({ stale: false }))

vi.mock('@/api/generated', async (real) => ({
  ...(await real<object>()),
  useOverview: () => ({
    data: { status: 200, data: { maps, sides } },
    isPlaceholderData: state.stale,
  }),
}))

const figure = (label: string) => screen.getByText(label).parentElement?.textContent

it('gives percent and sample for all maps, and for each side', () => {
  render(<TeamKpis team="a" window="all" />)
  expect(figure('Maps won')).toBe('Maps won40%4 of 10')
  expect(figure('Attack rounds won')).toBe('Attack rounds won40%24 of 60')
  expect(figure('Defence rounds won')).toBe('Defence rounds won60%30 of 50')
})

it('counts on the chosen map, and gives no percent under 8 maps', () => {
  render(<TeamKpis team="a" window="all" map="bind" />)
  expect(figure('Maps won')).toBe('Maps won1 of 2')
  expect(figure('Rounds won')).toBe('Rounds won47%14 of 30')
  expect(screen.queryByText('Attack rounds won')).toBeNull()
})

it('dims the figures while the new window loads', () => {
  state.stale = true
  const { container } = render(<TeamKpis team="a" window="all" />)
  expect(container.querySelector('dl')?.getAttribute('aria-busy')).toBe('true')
  expect(container.querySelector('dl')?.className).toContain('opacity-50')
})
