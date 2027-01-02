import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { beforeEach, expect, it, vi } from 'vitest'
import { RoundEnd, type RoundEnding, Side } from '@/api/generated'
import { RoundEndsBlock } from '@/components/economy/round-ends'

const url = vi.hoisted(() => ({ search: {} as Record<string, unknown> }))
type Go = { search: (now: object) => Record<string, unknown> }

vi.mock('@tanstack/react-router', async (real) => ({
  ...(await real<object>()),
  useNavigate: () => {
    const [, redraw] = useState<object>()
    return ({ search }: Go) => {
      url.search = search(url.search)
      redraw(url.search)
    }
  },
}))
vi.mock('@/hooks/data/use-teams', async (real) => ({
  ...(await real<object>()),
  usePageSearch: () => url.search,
}))

beforeEach(() => {
  url.search = {}
})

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
  expect(url.search).toEqual({ ends: 'lost' })
})

it('opens on the choice the address holds', () => {
  url.search = { ends: 'lost' }
  render(<RoundEndsBlock endings={ENDINGS} overtime={{ count: 0, total: 0 }} />)
  expect(screen.getByText('Defused')).toBeTruthy()
})

it('says nothing without a round', () => {
  const none = ENDINGS.map((e) => ({ ...e, rounds: { count: 0, total: 0 } }))
  const { container } = render(<RoundEndsBlock endings={none} overtime={{ count: 0, total: 0 }} />)
  expect(container.textContent).toBe('')
})
