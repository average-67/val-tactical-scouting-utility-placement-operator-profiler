import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { Spot } from '@/api/generated'
import { OwnersBlock, SpreadBlock } from '@/components/spots/spot-widgets'

vi.mock('@/components/shared/player-flag', () => ({ PlayerFlag: () => null }))

const spot = (over: Partial<Spot>): Spot =>
  ({
    cell: 1,
    callout: 'B Site',
    side: 'defender',
    ability: 'poison-cloud',
    agent: 'viper',
    rounds: { count: 34, total: 64 },
    owner: null,
    concentration: null,
    ...over,
  }) as Spot

describe('spot widgets', () => {
  it('lists only the spots one player always casts', () => {
    render(<OwnersBlock spots={[spot({ owner: 'neT' }), spot({ cell: 2 })]} />)
    expect(screen.getAllByRole('listitem')).toHaveLength(1)
    expect(screen.getByText('neT')).toBeTruthy()
  })

  it('counts the spots that lean on one series', () => {
    render(
      <SpreadBlock
        spots={[
          spot({ concentration: { top: { count: 12, total: 34 }, warn: false } }),
          spot({ cell: 2, concentration: { top: { count: 9, total: 12 }, warn: true } }),
          spot({ cell: 3 }),
        ]}
      />,
    )
    expect(screen.getByText('1 of 2 spots lean on one series.')).toBeTruthy()
    expect(screen.getByText('Mostly one series')).toBeTruthy()
  })
})
