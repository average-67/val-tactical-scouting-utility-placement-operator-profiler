import { describe, expect, it, vi } from 'vitest'
import { activeRemovals, cellFloor, noCellWhy } from '@/components/utility/utility-data'

describe('utility data', () => {
  it('names the opponent in the cell floor when one is chosen', () => {
    expect(cellFloor()).toBe('A cell needs 8 casts to show.')
    expect(cellFloor('Fusion')).toBe(
      'A cell needs 8 casts to show, here over the maps against Fusion.',
    )
  })
  it('says too few casts when the ability has a row, none when it has not', () => {
    const why = (hasRow: boolean) => noCellWhy({ ability: 'recon', hasRow })
    expect(why(true)).toContain('too few casts to publish a count.')
    expect(why(false)).toContain('no cast in these maps.')
  })
  it('offers one removal per active filter and clears by key', () => {
    const clear = vi.fn()
    const removals = activeRemovals({
      side: undefined,
      agent: ['sova'],
      player: [],
      ability: undefined,
      clear,
    })
    expect(removals.map((r) => r.label)).toEqual(['Remove Agent: Sova'])
    removals[0].run()
    expect(clear).toHaveBeenCalledWith('agent')
  })
})
