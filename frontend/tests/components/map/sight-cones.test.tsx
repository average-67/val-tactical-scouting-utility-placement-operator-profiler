import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { SightLine } from '@/api/generated'
import { SightCones } from '@/components/map/sight-cones'

const line = (over: Partial<SightLine> = {}): SightLine => ({
  side: 'defender',
  cell: 210,
  callout: 'Mid Cubby',
  bearing: 90,
  spread: 20,
  reach: 0.2,
  kills: { count: 5, total: 25 },
  series: 3,
  agent: 'chamber',
  ...over,
})

describe('SightCones', () => {
  it('draws one cone per spot, named with its agent, side and kills', () => {
    render(
      <SightCones
        lines={[line(), line({ side: 'attacker', cell: 50, agent: '' })]}
        grid={20}
        gun="Operator"
        onPick={() => {}}
        onHover={() => {}}
      />,
    )
    expect(
      screen.getByRole('button', { name: /Chamber, defence: 5 of 25 Operator kills/ }),
    ).toBeTruthy()
    expect(screen.getAllByRole('button')).toHaveLength(2)
  })

  it('picks a cone, and picking it again lets it go', () => {
    const onPick = vi.fn()
    const { rerender } = render(
      <SightCones lines={[line()]} grid={20} gun="Operator" onPick={onPick} onHover={() => {}} />,
    )
    fireEvent.click(screen.getByRole('button'))
    expect(onPick).toHaveBeenLastCalledWith('defender|210')
    rerender(
      <SightCones
        lines={[line()]}
        grid={20}
        gun="Operator"
        active="defender|210"
        onPick={onPick}
        onHover={() => {}}
      />,
    )
    fireEvent.click(screen.getByRole('button'))
    expect(onPick).toHaveBeenLastCalledWith(undefined)
  })
})
