import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'

const at = vi.hoisted(() => ({ lineup: [{ name: 'OXY' }, { name: 'Xeppaa' }], gone: '' }))
vi.mock('@/hooks/data/use-teams', () => ({
  useRouteTeam: () => 'cloud9',
  useTeamList: () => ({ name: () => 'Cloud9' }),
}))
vi.mock('@/hooks/data/use-lineup', () => ({ useLineup: () => ({ lineup: at.lineup }) }))
vi.mock('@/hooks/address/use-pick', () => ({
  usePick: (key: string) => ({ setPick: () => (at.gone = key) }),
}))

import { NotHeld } from '@/components/operator/not-held'

beforeEach(() => {
  at.gone = ''
})

it('says that the player did not hold the gun, and takes the player off', () => {
  render(<NotHeld player="Xeppaa" agent="jett" gun="Operator" />)
  expect(screen.getByRole('heading').textContent).toBe('Xeppaa did not hold the Operator')
  fireEvent.click(screen.getByRole('button', { name: 'Remove Player: Xeppaa' }))
  expect(at.gone).toBe('player')
})

it('says when the player is not in the lineup', () => {
  render(<NotHeld player="Nobody" gun="Operator" />)
  expect(screen.getByRole('heading').textContent).toBe('Nobody is not in this lineup')
})

it('speaks of the agent when only an agent is chosen', () => {
  render(<NotHeld agent="sage" gun="Vandal" />)
  expect(screen.getByRole('heading').textContent).toBe('Nobody held the Vandal as Sage')
  fireEvent.click(screen.getByRole('button', { name: 'Remove Agent: Sage' }))
  expect(at.gone).toBe('agent')
})
