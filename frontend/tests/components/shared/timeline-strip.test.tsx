import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { TimelineStrip } from '@/components/shared/timeline-strip'

afterEach(cleanup)
const marks = [
  { label: 'Plant', seconds: 80, sample: { count: 12, total: 20 } },
  { label: 'First contact', seconds: 150, sample: { count: 3, total: 5 } },
  { label: 'Early', seconds: 20, sample: { count: 10, total: 10 } },
]

it('round axis ticks, sorted list, x of n, clamp and dim', () => {
  const { container } = render(<TimelineStrip marks={marks} axis="round" unit="rounds" />)
  expect(screen.getByText('25 s')).toBeTruthy()
  expect(screen.getByText('100 s')).toBeTruthy()
  const rows = [...container.querySelectorAll('li')].map((l) => l.textContent)
  expect(rows[0]).toContain('Early')
  expect(rows[2]).toContain('First contact')
  expect(rows[1]).toContain('12 of 20 rounds')
  const small = screen.getByLabelText('First contact, 150 s, 3 of 5 rounds')
  expect(small.className).toContain('opacity-40')
  expect(small.getAttribute('style')).toContain('left: 100%')
})

it('game axis shows minutes and onPick fires', () => {
  const onPick = vi.fn()
  render(<TimelineStrip marks={marks} onPick={onPick} />)
  expect(screen.getByText('15 min')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: /Plant/ }))
  expect(onPick).toHaveBeenCalledWith('Plant')
})
