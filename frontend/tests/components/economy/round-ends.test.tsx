import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { RoundEnd, type RoundEnding, Side } from '@/api/generated'
import { RoundEndsBlock } from '@/components/economy/round-ends'

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
}

const ending = (side: Side, won: boolean, ended: RoundEnd, count: number): RoundEnding => ({
  side,
  won,
  ended,
  rounds: { count, total: 40 },
  league: { count: 500, total: 1000 },
})

const ENDINGS = [
  ending(Side.attacker, true, RoundEnd.elimination, 28),
  ending(Side.attacker, true, RoundEnd.spike, 12),
  ending(Side.attacker, false, RoundEnd.defuse, 10),
  ending(Side.attacker, false, RoundEnd.elimination, 30),
]

it('shows how won rounds end, and lost ones after a press', () => {
  render(<RoundEndsBlock endings={ENDINGS} overtime={{ count: 12, total: 20 }} />)
  expect(screen.getByText('Exploded')).toBeTruthy()
  expect(screen.getByText('30%')).toBeTruthy()
  expect(screen.getByText(/12\/20 maps/)).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Rounds lost' }))
  expect(screen.queryByText('Exploded')).toBeNull()
  expect(screen.getByText('Defused')).toBeTruthy()
})

it('says nothing without a round', () => {
  const none = ENDINGS.map((e) => ({ ...e, rounds: { count: 0, total: 0 } }))
  const { container } = render(<RoundEndsBlock endings={none} overtime={{ count: 0, total: 0 }} />)
  expect(container.textContent).toBe('')
})
