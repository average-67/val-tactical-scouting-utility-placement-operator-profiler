import { cleanup, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { OperatorOut } from '@/api/generated'
import { HoldTimes } from '@/components/operator/operator-sections'

vi.mock('@/components/map/use-side-search', () => ({ useSideSearch: () => () => {} }))

const share = { count: 9, total: 18 }

it('lets a side be pressed only when the page can filter by it', () => {
  const o = {
    hold: { attacker: share, defender: share },
    league_hold: { attacker: share, defender: share },
    by_buy: {},
  } as unknown as OperatorOut
  render(<HoldTimes o={o} gun="Operator" pickable={false} />)
  expect(screen.queryByRole('button', { name: /Attack|Defence/ })).toBeNull()
  cleanup()
  render(<HoldTimes o={o} gun="Operator" pickable />)
  expect(screen.getAllByRole('button', { name: /Attack|Defence/ })).toHaveLength(2)
})
