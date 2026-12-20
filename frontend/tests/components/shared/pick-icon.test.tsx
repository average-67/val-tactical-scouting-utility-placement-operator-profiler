import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

const navigate = vi.fn()
let search: Record<string, unknown> = { window: '2025', pick: 'sova' }
vi.mock('@tanstack/react-router', () => ({ useNavigate: () => navigate }))
vi.mock('@/hooks/use-teams', () => ({ usePageSearch: () => search }))

import { PickChip } from '@/components/shared/pick-chip'
import { PickIcon } from '@/components/shared/pick-icon'

afterEach(() => {
  cleanup()
  navigate.mockClear()
  search = { window: '2025', pick: 'sova' }
})

it('is pressed when picked and toggles off on click, keeping other keys', () => {
  render(<PickIcon kind="agent" name="sova" />)
  const b = screen.getByRole('button', { name: 'Filter by sova' })
  expect(b.getAttribute('aria-pressed')).toBe('true')
  fireEvent.click(b)
  const arg = navigate.mock.calls[0][0]
  expect(arg.replace).toBe(true)
  expect(arg.search).toEqual({ window: '2025', pick: undefined })
})

it('ability writes the ability key', () => {
  render(<PickIcon kind="ability" name="recon-bolt" />)
  fireEvent.click(screen.getByRole('button', { name: 'Filter by recon-bolt' }))
  expect(navigate.mock.calls[0][0].search.ability).toBe('recon-bolt')
})

it('chip shows the pick and clears only pick', () => {
  render(<PickChip />)
  expect(screen.getByText('Showing: Sova')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
  expect(navigate.mock.calls[0][0].search).toEqual({ window: '2025', pick: undefined })
  cleanup()
  search = {}
  const { container } = render(<PickChip />)
  expect(container.textContent).toBe('')
})
