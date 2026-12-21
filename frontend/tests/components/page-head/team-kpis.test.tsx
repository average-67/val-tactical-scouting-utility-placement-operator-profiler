import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { TeamKpis } from '@/components/page-head/team-kpis'

const maps = [
  { map: 'ascent', maps: { count: 3, total: 5 }, rounds: { count: 40, total: 80 } },
  { map: 'bind', maps: { count: 1, total: 2 }, rounds: { count: 14, total: 30 } },
]
const operator = (map?: string) => ({
  won_with: map ? { count: 7, total: 12 } : { count: 20, total: 30 },
})

// the overview answer is the previous window's while a new one loads
let loading = false

vi.mock('@/api/generated', () => ({
  useOverview: () => ({
    data: { status: 200, data: { maps, record: { count: 2, total: 4 } } },
    isPlaceholderData: loading,
  }),
  useOperator: (_t: string, p: { map?: string }) => ({
    data: { status: 200, data: operator(p.map) },
    isPlaceholderData: false,
  }),
}))

const series = { count: 2, total: 4 }

describe('TeamKpis', () => {
  it('counts every map without a map', () => {
    render(<TeamKpis team="a" series={series} />)
    expect(screen.getByText('Maps won').nextElementSibling?.textContent).toBe('4 of 7')
    expect(screen.getByText('With Operator').nextElementSibling?.textContent).toBe('20 of 30')
  })

  it('counts on the chosen map and keeps the series', () => {
    render(<TeamKpis team="a" series={series} map="bind" />)
    expect(screen.getByText('Maps won').nextElementSibling?.textContent).toBe('1 of 2')
    expect(screen.getByText('Rounds won').nextElementSibling?.textContent).toBe('14 of 30')
    expect(screen.getByText('With Operator').nextElementSibling?.textContent).toBe('7 of 12')
    expect(screen.getByText('Series won').nextElementSibling?.textContent).toBe('2 of 4')
  })

  it('dims the figures while the new window loads', () => {
    loading = true
    const { container, unmount } = render(<TeamKpis team="a" series={series} />)
    expect(container.querySelector('dl')?.getAttribute('aria-busy')).toBe('true')
    expect(container.querySelector('dl')?.className).toContain('opacity-50')
    unmount()
    loading = false
    render(<TeamKpis team="a" series={series} />)
    expect(screen.getByText('Maps won').closest('dl')?.getAttribute('aria-busy')).toBe('false')
  })
})
